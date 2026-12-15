// The visual panel is mouse-transparent throughout a live session. Keep
// AppKit out of wheel dispatch. Claim strokes *before* a page sees a down.
#include "input-routing.hpp"

namespace {
using annotation_input::Action;
using annotation_input::Contact;
using annotation_input::Layout;
using InkPoint = annotation_input::Point;
using InkRect = annotation_input::Rect;
using annotation_input::Route;

static __weak NSWindow *inkWindow;
static CFMachPortRef inkTap;
static CFRunLoopSourceRef inkSource;
static NSInteger pressedWindow;
static int pressedDigit;
static Layout inkLayout;
static Contact inkContact;
static CGEventRef savedDown;
static napi_threadsafe_function inkCallback;
static napi_env inkEnv;
static uint64_t inkGeneration, lastWheel;
static bool originalIgnore, originalHides, originalKeyPolicy;


struct InkSample { uint64_t generation; int phase; double x, y; int digit; };

static void DeliverInk(napi_env env, napi_value callback, void *, void *data) {
    const auto sample = *static_cast<InkSample *>(data);
    delete static_cast<InkSample *>(data);
    if (!env || !callback || sample.generation != inkGeneration) return;
    napi_value receiver, args[4];
    napi_get_undefined(env, &receiver);
    napi_create_int32(env, sample.phase, &args[0]);
    napi_create_double(env, sample.x, &args[1]);
    napi_create_double(env, sample.y, &args[2]);
    napi_create_int32(env, sample.digit, &args[3]);
    napi_call_function(env, receiver, callback, 4, args, nullptr);
}

static bool SendInk(int phase, InkPoint p = {}, int digit = 0) {
    if (!inkCallback) return false;
    const NSSize size = inkWindow.contentView.bounds.size;
    auto *sample = new InkSample{inkGeneration, phase,
        std::clamp(p.x / std::max(1.0, size.width), 0.0, 1.0),
        std::clamp(p.y / std::max(1.0, size.height), 0.0, 1.0), digit};
    if (napi_call_threadsafe_function(inkCallback, sample, napi_tsfn_nonblocking) == napi_ok) return true;
    delete sample;
    return false;
}

static void DropSavedDown() {
    if (savedDown) CFRelease(savedDown);
    savedDown = nullptr;
}

static void CancelContact(bool interrupt = false) {
    if (inkContact.drawing()) SendInk(3);
    if (interrupt && inkContact.intercepted()) inkContact.cancel();
    else inkContact.reset();
    DropSavedDown();
    pressedWindow = 0;
    pressedDigit = 0;
}

static void CleanupInk(void *);
static void EndLongInput(bool failed = false, bool exiting = false) {
    if (inkTap) CGEventTapEnable(inkTap, false);
    if (inkSource) {
        CFRunLoopRemoveSource(CFRunLoopGetMain(),inkSource,kCFRunLoopCommonModes);
        CFRelease(inkSource);
        inkSource=nullptr;
    }
    if (inkTap) {
        CFMachPortInvalidate(inkTap);
        CFRelease(inkTap);
        inkTap=nullptr;
    }
    if (inkEnv && !exiting) napi_remove_env_cleanup_hook(inkEnv, CleanupInk, nullptr);
    inkEnv = nullptr;
    if (inkCallback) {
        // Discard pending events from the old area, including delayed clicks.
        ++inkGeneration;
        if (!exiting) {
            SendInk(3);
            if (failed) SendInk(6);
        }
        napi_release_threadsafe_function(inkCallback, exiting ? napi_tsfn_abort : napi_tsfn_release);
        inkCallback = nullptr;
    }
    CancelContact();
    inkWindow.ignoresMouseEvents = failed || !inkWindow.visible || originalIgnore;
    inkWindow.hidesOnDeactivate = originalHides;
    if ([inkWindow isKindOfClass:NSPanel.class])
        ((NSPanel *)inkWindow).becomesKeyOnlyIfNeeded = originalKeyPolicy;
    inkWindow = nil;
    inkLayout = Layout{};
    lastWheel = 0;
}
static void CleanupInk(void *) { EndLongInput(false, true); }

static InkPoint LocalPoint(NSWindow *window, NSPoint inWindow) {
    NSView *view = window.contentView;
    const NSRect bounds = view.bounds;
    NSPoint point = [view convertPoint:inWindow fromView:nil];
    return {point.x - NSMinX(bounds),
            view.flipped ? point.y - NSMinY(bounds) : NSMaxY(bounds) - point.y};
}


// Only consume unmodified 1–5 over the recording region. Skip text entry,
// shortcuts and other apps' controls. Never translate or store typed text.
static unsigned int annotationDigits;
static int digitForKey(CGEventRef event) {
    const auto code=CGEventGetIntegerValueField(event,kCGKeyboardEventKeycode);
    constexpr int keys[]={18,19,20,21,23,83,84,85,86,87};
    for(int i=0;i<10;++i)if(code==keys[i])return i+1;
    return 0;
}
static int BoxKey(CGEventRef event) {
    if (CGEventGetFlags(event) & (kCGEventFlagMaskControl | kCGEventFlagMaskCommand | kCGEventFlagMaskAlternate)) return 0;
    // A consumed key-down may not appear in combined-session key state.
    if(inkLayout.recording)for(int k=1;k<=10;++k)
        if(annotationDigits&(1u<<k))return 1+(k-1)%5;
    constexpr CGKeyCode digits[]={18,19,20,21,23}, keypad[]={83,84,85,86,87};
    for(int i=0;i<5;++i) {
        if(CGEventSourceKeyState(kCGEventSourceStateCombinedSessionState,digits[i]) ||
           CGEventSourceKeyState(kCGEventSourceStateCombinedSessionState,keypad[i])) return i+1;
    }
    return 0;
}

static CGEventRef RouteInk(CGEventTapProxy proxy, CGEventType type, CGEventRef event, void *) {
  @autoreleasepool {
    if (!inkTap) return event;
    if (type==kCGEventKeyUp || type==kCGEventKeyDown) {
        const int k=digitForKey(event);
        if (!k || !inkLayout.recording) return event;
        const unsigned int bit=1u<<k;
        if (type==kCGEventKeyUp) {
            if (!(annotationDigits&bit)) return event;
            annotationDigits &= ~bit;
            if(!annotationDigits && !inkContact.intercepted()) SendInk(11);
            return nullptr;
        }
        if ((annotationDigits&bit) && CGEventGetIntegerValueField(event,kCGKeyboardEventAutorepeat)) return nullptr;
        annotationDigits&=~bit;
        if (inkLayout.typing || (CGEventGetFlags(event)&(kCGEventFlagMaskAlternate|kCGEventFlagMaskCommand|kCGEventFlagMaskControl|kCGEventFlagMaskShift))) return event;
    }
    if (type==kCGEventTapDisabledByTimeout || type==kCGEventTapDisabledByUserInput) {
        CancelContact();
        if(annotationDigits){annotationDigits=0; SendInk(11);}
        if (type==kCGEventTapDisabledByTimeout) CGEventTapEnable(inkTap,true);
        if (type==kCGEventTapDisabledByUserInput || !CGEventTapIsEnabled(inkTap)) EndLongInput(true);
        return event;
    }
    NSWindow *window=inkWindow;
    if (!window || !window.visible || !window.onActiveSpace || NSApp.modalWindow || window.attachedSheet) {
        if (inkContact.held()) CancelContact();
        return event;
    }
    const CGPoint pt=CGEventGetLocation(event);
    const NSPoint screen=NSMakePoint(pt.x, NSMaxY(NSScreen.screens.firstObject.frame)-pt.y);
    const auto p=LocalPoint(window,[window convertPointFromScreen:screen]);
    const auto now=CGEventGetTimestamp(event);
    if (type==kCGEventKeyDown) {
        if (!inkLayout.area.contains(p)||inkLayout.controlAt(p)||!NSPointInRect(screen,window.screen.visibleFrame))return event;
        const int k=digitForKey(event);
        if(!SendInk(10,p,1+(k-1)%5))return event;
        annotationDigits|=1u<<k;
        return nullptr;
    }
    if (type==kCGEventScrollWheel) {
        // Never consume, synthesise, retarget or delay the original scroll.
        const auto dy=CGEventGetIntegerValueField(event,kCGScrollWheelEventPointDeltaAxis1);
        const auto lines=CGEventGetIntegerValueField(event,kCGScrollWheelEventDeltaAxis1);
        if ((dy || lines) && inkLayout.area.contains(p) && (!lastWheel || now-lastWheel>=12000000)) {
            lastWheel=now;
            SendInk(5,p,(dy ? dy : lines)<0 ? 1 : -1);
        }
        return event;
    }
    if (type==kCGEventLeftMouseDragged && inkContact.held() && inkContact.route()==Route::Controls){
        SendInk(12,p);return nullptr;
    }
    if (type==kCGEventLeftMouseDown) {
        CancelContact();
        if (!NSPointInRect(screen,window.frame)) return event;
        const bool control=inkLayout.controlAt(p);
        if (!control && !NSPointInRect(screen,window.screen.visibleFrame)) return event;
        auto route=inkLayout.hit(p, CGEventGetFlags(event)&kCGEventFlagMaskAlternate, false);
        if (route==Route::Page) return event;
        if (route==Route::Controls) {
            inkContact.down(p,route);
            SendInk(8,p);
            return nullptr;
        }
        pressedDigit=BoxKey(event);
        if (pressedDigit) route=Route::Ink;
        inkContact.down(p,route);
        if (route==Route::Record) {
            pressedWindow=[NSWindow windowNumberAtPoint:screen belowWindowWithWindowNumber:window.windowNumber];
            savedDown=CGEventCreateCopy(event);
        }
        return nullptr;
    }
    const bool release=type==kCGEventLeftMouseUp;
    if (inkContact.held() && inkContact.route()==Route::Controls) {
        if (release) {
            SendInk(9,p);
            CancelContact();
        }
        return nullptr;
    }
    if (inkContact.intercepted() && !inkContact.drawing() && !pressedDigit) pressedDigit=BoxKey(event);
    const auto action=inkContact.advance(p,release);
    if (action==Action::Pass) return event;
    const auto start=inkContact.start();
    if (action==Action::PageClick) {
        // Post the original down downstream only after release proved this
        // was a click. Return that very release. A drag never reaches the app.
        const bool click=!pressedDigit && savedDown && pressedWindow>0 &&
            inkLayout.area.contains(p) && !inkLayout.controlAt(p) &&
            [NSWindow windowNumberAtPoint:screen belowWindowWithWindowNumber:window.windowNumber]==pressedWindow;
        if (click) {
            CGEventTapPostEvent(proxy,savedDown);
            SendInk(4,start);
        }
        CancelContact();
        return click ? event : nullptr;
    }
    if (action==Action::Hold) return nullptr;
    DropSavedDown();
    bool ok=true;
    if (action==Action::InkClick || action==Action::BeginMove || action==Action::BeginEnd)
        ok=SendInk(0,start,pressedDigit);
    if (ok) {
        const int phase=(action==Action::Move || action==Action::BeginMove)?1:2;
        ok=SendInk(phase, action==Action::InkClick ? start : inkLayout.area.clip(p), pressedDigit);
    }
    if (!ok) EndLongInput(true);
    return nullptr;
  }
}

static bool ParseInkRect(id value, InkRect &result) {
    if (![value isKindOfClass:NSArray.class] || [value count] != 4) return false;
    double values[4];
    for (NSUInteger i = 0; i < 4; ++i) {
        id n = [(NSArray *)value objectAtIndex:i];
        if (![n isKindOfClass:NSNumber.class]) return false;
        values[i] = [n doubleValue];
        if (!std::isfinite(values[i]) || std::abs(values[i]) > 100000) return false;
    }
    result = {values[0], values[1], values[2], values[3]};
    return result.width > 0 && result.height > 0;
}

static bool ConfigureInk(napi_env env, size_t count, napi_value *args) {
    if (count != 7 && count != 8) return false;
    size_t length = 0;
    void *buffer = nullptr;
    if (napi_get_buffer_info(env, args[0], &buffer, &length) != napi_ok ||
        length != sizeof(void *) || !buffer) return false;
    void *raw = nullptr;
    memcpy(&raw, buffer, sizeof(raw));
    NSWindow *window = ((__bridge NSView *)raw).window;
    if (!window || !window.visible || !window.contentView) return false;
    const auto size = window.contentView.bounds.size;
    Layout next;
    next.area = {0, 0, size.width, size.height};
    if (size.width <= 0 || size.height <= 0 ||
        napi_get_value_bool(env, args[5], &next.typing) != napi_ok) return false;
    const InkRect toolbar{Number(env, args[1]), Number(env, args[2]), Number(env, args[3]), Number(env, args[4])};
    if (toolbar.width > 0 && toolbar.height > 0) next.controls.push_back(toolbar);
    if (count == 8) {
        NSData *data = DataArgument(env, args[7]);
        if (!data || !data.length || data.length > 65536) return false;
        NSDictionary *options = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        if (![options isKindOfClass:NSDictionary.class]) return false;
        next.recording = [options[@"mode"] isEqual:@"record"];
        if (!next.recording && ![options[@"mode"] isEqual:@"long"]) return false;
        next.forceInk = [options[@"forceInk"] isEqual:@YES];
        id area = options[@"area"];
        if (area && area != NSNull.null && !ParseInkRect(area, next.area)) return false;
        id rects = options[@"rects"];
        if (rects && (![rects isKindOfClass:NSArray.class] || [rects count] > 96)) return false;
        for (id item in rects) {
            InkRect control;
            if (ParseInkRect(item, control)) next.controls.push_back(control);
        }
    }
    if (inkTap && (window != inkWindow || inkLayout.recording != next.recording)) EndLongInput();
    const bool starting = !inkTap;
    if (starting) {
        if (!CanPostInput()) return false;
        ++inkGeneration;
        originalIgnore = window.ignoresMouseEvents;
        originalHides = window.hidesOnDeactivate;
        if ([window isKindOfClass:NSPanel.class])
            originalKeyPolicy = ((NSPanel *)window).becomesKeyOnlyIfNeeded;
        inkWindow = window;
        napi_value label;
        napi_create_string_utf8(env, "屏幕批注手势", NAPI_AUTO_LENGTH, &label);
        if (napi_create_threadsafe_function(env, args[6], nullptr, label, 0, 1, nullptr, nullptr,
                                           nullptr, DeliverInk, &inkCallback) != napi_ok) return false;
        if (napi_add_env_cleanup_hook(env, CleanupInk, nullptr) != napi_ok) return false;
        inkEnv = env;
        annotationDigits=0;
        const CGEventMask mask=(next.recording?(CGEventMaskBit(kCGEventKeyDown)|CGEventMaskBit(kCGEventKeyUp)):0) | CGEventMaskBit(kCGEventLeftMouseDown) | CGEventMaskBit(kCGEventLeftMouseDragged) |
            CGEventMaskBit(kCGEventLeftMouseUp) | CGEventMaskBit(kCGEventScrollWheel);
        inkTap=CGEventTapCreate(kCGSessionEventTap,kCGHeadInsertEventTap,kCGEventTapOptionDefault,
                                mask,RouteInk,nullptr);
        if (!inkTap) return false;
        inkSource=CFMachPortCreateRunLoopSource(kCFAllocatorDefault,inkTap,0);
        if (!inkSource) return false;
        CFRunLoopAddSource(CFRunLoopGetMain(),inkSource,kCFRunLoopCommonModes);
        CGEventTapEnable(inkTap,true);
    }
    if (!inkTap || !CGEventTapIsEnabled(inkTap)) return false;
    window.ignoresMouseEvents=YES;
    if (next.area.x != inkLayout.area.x || next.area.y != inkLayout.area.y ||
        next.area.width != inkLayout.area.width || next.area.height != inkLayout.area.height)
        CancelContact(true);
    if (starting) {
        window.hidesOnDeactivate = NO;
        // Keep recording controls available while another app is active. A
        // click in that app should operate the player, not dismiss our panel.
        if (next.recording && [window isKindOfClass:NSPanel.class])
            ((NSPanel *)window).becomesKeyOnlyIfNeeded = YES;
    }
    const bool returnFocus = next.recording && !next.typing && (starting || inkLayout.typing);
    inkLayout = std::move(next);
    if (returnFocus && window.keyWindow && NSApp.active && !NSApp.modalWindow) {
        // Keep our isolated player in front when it really is the source.
        // Deactivating the whole app here would expose the window behind it.
        const uint32_t media=activeCapture.mediaWindow;
        NSWindow *playing=(media && SourceWindow(env,args[0],activeCapture)==media)
            ? [NSApp windowWithWindowNumber:media] : nil;
        if (playing && playing.visible && !playing.miniaturized) [playing makeKeyAndOrderFront:nil];
        else [NSApp deactivate];
    }
    return inkTap != nullptr;
}

static napi_value LongInput(napi_env env, napi_callback_info info) {
    napi_value args[8], result;
    size_t count = 8;
    napi_get_cb_info(env, info, &count, args, nullptr, nullptr);
    const bool active = ConfigureInk(env, count, args);
    if (!active) EndLongInput();
    napi_get_boolean(env, active, &result);
    return result;
}
} // namespace
