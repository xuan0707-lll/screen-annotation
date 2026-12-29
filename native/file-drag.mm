#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#include <node_api.h>
#include <cstring>
#include "screenshot-picker.inc"

@interface AnnotationFileDrag : NSObject <NSDraggingSource>
@property(nonatomic) napi_threadsafe_function completion;
@property(nonatomic, strong) id monitor;
@property(nonatomic, weak) NSView *view;
@property(nonatomic, strong) NSArray<NSDraggingItem *> *items;
@property(nonatomic) NSPoint origin;
- (void)finish:(BOOL)accepted;
@end

static AnnotationFileDrag *activeDrag;

static void ReportDrop(napi_env env, napi_value callback, void *, void *data) {
    if (!env || !callback) return;
    napi_value receiver, accepted;
    napi_get_undefined(env, &receiver);
    napi_get_boolean(env, data != nullptr, &accepted);
    napi_call_function(env, receiver, callback, 1, &accepted, nullptr);
}

@implementation AnnotationFileDrag
- (NSDragOperation)draggingSession:(NSDraggingSession *)session
    sourceOperationMaskForDraggingContext:(NSDraggingContext)context {
    return NSDragOperationCopy;
}

- (void)draggingSession:(NSDraggingSession *)session
    endedAtPoint:(NSPoint)point operation:(NSDragOperation)operation {
    [self finish:operation != NSDragOperationNone];
}

- (void)finish:(BOOL)accepted {
    if (activeDrag != self) return;
    if (self.monitor) [NSEvent removeMonitor:self.monitor];
    self.monitor = nil;
    napi_call_threadsafe_function(self.completion, accepted ? reinterpret_cast<void *>(1) : nullptr, napi_tsfn_nonblocking);
    napi_release_threadsafe_function(self.completion, napi_tsfn_release);
    activeDrag = nil;
}
@end

static NSData *BufferArgument(napi_env env, napi_value argument) {
    void *bytes;
    size_t length;
    if (napi_get_buffer_info(env, argument, &bytes, &length) != napi_ok) return nil;
    return [NSData dataWithBytes:bytes length:length];
}

static napi_value StartDrag(napi_env env, napi_callback_info info) {
    size_t count = 4;
    napi_value args[4], result;
    napi_get_boolean(env, false, &result);
    if (napi_get_cb_info(env, info, &count, args, nullptr, nullptr) != napi_ok ||
        count != 4 || activeDrag || !NSThread.isMainThread) return result;

    NSData *handleBytes = BufferArgument(env, args[0]);
    if (handleBytes.length != sizeof(void *)) return result;
    void *handle;
    memcpy(&handle, handleBytes.bytes, sizeof(handle));
    NSView *view = (__bridge NSView *)handle;
    NSWindow *window = view.window;
    if (!window || !(NSEvent.pressedMouseButtons & 1)) return result;

    uint32_t fileCount;
    if (napi_get_array_length(env, args[1], &fileCount) != napi_ok || fileCount == 0) return result;
    NSImage *image = [[NSImage alloc] initWithData:BufferArgument(env, args[2])];
    if (!image) return result;
    NSPoint position = [window convertPointFromScreen:NSEvent.mouseLocation];
    NSPoint local = [view convertPoint:position fromView:nil];
    NSMutableArray<NSDraggingItem *> *items = [NSMutableArray arrayWithCapacity:fileCount];
    for (uint32_t index = 0; index < fileCount; index++) {
        napi_value path;
        char buffer[4096];
        size_t length = 0;
        if (napi_get_element(env, args[1], index, &path) != napi_ok ||
            napi_get_value_string_utf8(env, path, buffer, sizeof(buffer), &length) != napi_ok ||
            !length || length >= sizeof(buffer) - 1) return result;
        NSString *name = [[NSString alloc] initWithBytes:buffer length:length encoding:NSUTF8StringEncoding];
        if (!name) return result;
        NSDraggingItem *item = [[NSDraggingItem alloc] initWithPasteboardWriter:[NSURL fileURLWithPath:name]];
        CGFloat offset = MIN(index, 3) * 4;
        [item setDraggingFrame:NSMakeRect(local.x - 33 + offset, local.y - 22 + offset, 66, 44)
                      contents:image];
        [items addObject:item];
    }
    AnnotationFileDrag *source = [AnnotationFileDrag new];
    napi_value label;
    napi_threadsafe_function completion;
    napi_create_string_utf8(env, "Annotation file drag", NAPI_AUTO_LENGTH, &label);
    if (napi_create_threadsafe_function(env, args[3], nullptr, label, 0, 1, nullptr, nullptr,
        nullptr, ReportDrop, &completion) != napi_ok) return result;
    source.completion = completion;
    source.view = view;
    source.origin = position;
    source.items = items;
    activeDrag = source;
    __weak AnnotationFileDrag *weakSource = source;
    source.monitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskLeftMouseDragged | NSEventMaskLeftMouseUp
        handler:^NSEvent *(NSEvent *event) {
            AnnotationFileDrag *drag = weakSource;
            if (!drag) return event;
            if (event.type == NSEventTypeLeftMouseUp || !drag.view.window) {
                [drag finish:NO];
                return event;
            }
            NSPoint here = event.locationInWindow;
            if (hypot(here.x - drag.origin.x, here.y - drag.origin.y) < 5) return event;
            [NSEvent removeMonitor:drag.monitor];
            drag.monitor = nil;
            @try {
                [drag.view beginDraggingSessionWithItems:drag.items event:event source:drag];
                return nil;
            } @catch (NSException *exception) {
                NSLog(@"Screen annotation drag could not start: %@", exception.reason);
                [drag finish:NO];
                return event;
            }
        }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 8 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        AnnotationFileDrag *drag = weakSource;
        if (drag.monitor) [drag finish:NO];
    });
    napi_get_boolean(env, true, &result);
    return result;
}

static napi_value HasScreenAccess(napi_env env, napi_callback_info info) {
    napi_value allowed;
    napi_get_boolean(env, CGPreflightScreenCaptureAccess(), &allowed);
    return allowed;
}

static napi_value RequestScreenAccess(napi_env env, napi_callback_info info) {
    napi_value allowed;
    napi_get_boolean(env, CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess(), &allowed);
    return allowed;
}

// Keep the tray above application windows when Spaces or Stage Manager changes.
static id spaceObserver;

static napi_value SetTrayFloating(napi_env env, napi_callback_info info) {
    size_t count = 2;
    napi_value args[2];
    napi_get_cb_info(env,info,&count,args,nullptr,nullptr);
    if (count != 2) return nullptr;
    NSData *handle = BufferArgument(env,args[0]);
    if (handle.length != sizeof(void *)) return nullptr;
    void *raw = nullptr;
    [handle getBytes:&raw length:sizeof(raw)];
    NSWindow *window = ((__bridge NSView *)raw).window;
    bool visible = false;
    napi_get_value_bool(env,args[1],&visible);
    NSNotificationCenter *center = NSWorkspace.sharedWorkspace.notificationCenter;
    if (spaceObserver) [center removeObserver:spaceObserver];
    spaceObserver = nil;
    if (!visible || !window) return nullptr;
    // The editor deliberately deactivates the app. Its teardown can order
    // this panel out even though Electron has already called showInactive.
    window.hidesOnDeactivate = NO;
    window.ignoresMouseEvents = NO;
    window.level = NSStatusWindowLevel;
    NSWindowCollectionBehavior behavior = NSWindowCollectionBehaviorCanJoinAllSpaces |
        NSWindowCollectionBehaviorStationary | NSWindowCollectionBehaviorFullScreenAuxiliary |
        NSWindowCollectionBehaviorIgnoresCycle;
    if (@available(macOS 13.0,*)) behavior |= NSWindowCollectionBehaviorCanJoinAllApplications;
    window.collectionBehavior = behavior;
    if (NSApp.hidden) [NSApp unhideWithoutActivation];
    [window orderFrontRegardless];
    __weak NSWindow *trayWindow = window;
    spaceObserver = [center addObserverForName:NSWorkspaceActiveSpaceDidChangeNotification object:nil
        queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
            NSWindow *tray = trayWindow;
            if (tray && !NSApp.hidden && !tray.miniaturized) [tray orderFrontRegardless];
        }];
    return nullptr;
}

static napi_value TrayState(napi_env env, napi_callback_info info) {
    size_t count = 1;
    napi_value arg, result;
    if (!NSThread.isMainThread ||
        napi_get_cb_info(env,info,&count,&arg,nullptr,nullptr) != napi_ok || count != 1) return nullptr;
    NSData *handle = BufferArgument(env,arg);
    if (handle.length != sizeof(void *)) return nullptr;
    void *raw = nullptr;
    [handle getBytes:&raw length:sizeof(raw)];
    NSWindow *window = ((__bridge NSView *)raw).window;
    if (!window) return nullptr;
    napi_create_object(env,&result);
    auto flag = [&](const char *name, bool state) {
        napi_value value;
        napi_get_boolean(env,state,&value);
        napi_set_named_property(env,result,name,value);
    };
    flag("visible", window.visible && !window.miniaturized && !NSApp.hidden && window.alphaValue > 0);
    flag("onSpace", window.onActiveSpace);
    flag("occluded", !(window.occlusionState & NSWindowOcclusionStateVisible));
    return result;
}

void RegisterLiveCapture(napi_env env, napi_value exports);

NAPI_MODULE_INIT() {
    napi_value function;
    napi_create_function(env, "startDrag", NAPI_AUTO_LENGTH, StartDrag, nullptr, &function);
    napi_set_named_property(env, exports, "startDrag", function);
    napi_create_function(env, "hasScreenAccess", NAPI_AUTO_LENGTH, HasScreenAccess, nullptr, &function);
    napi_set_named_property(env, exports, "hasScreenAccess", function);
    napi_create_function(env, "requestScreenAccess", NAPI_AUTO_LENGTH, RequestScreenAccess, nullptr, &function);
    napi_set_named_property(env, exports, "requestScreenAccess", function);
    napi_create_function(env, "pickScreenshot", NAPI_AUTO_LENGTH, PickScreenshot, nullptr, &function);
    napi_set_named_property(env, exports, "pickScreenshot", function);
    napi_create_function(env, "cancelPickScreenshot", NAPI_AUTO_LENGTH, CancelPickScreenshot, nullptr, &function);
    napi_set_named_property(env, exports, "cancelPickScreenshot", function);
    napi_create_function(env, "setTrayFloating", NAPI_AUTO_LENGTH, SetTrayFloating, nullptr, &function);
    napi_set_named_property(env, exports, "setTrayFloating", function);
    napi_create_function(env, "trayState", NAPI_AUTO_LENGTH, TrayState, nullptr, &function);
    napi_set_named_property(env, exports, "trayState", function);
    RegisterLiveCapture(env, exports);

    return exports;
}
