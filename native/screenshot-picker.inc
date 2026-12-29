#import <ScreenCaptureKit/ScreenCaptureKit.h>
#include <memory>

// Use only the filter chosen by the user in this invocation. The picker is
// process-wide, so never take over a picker or modify an existing stream.
@interface AnnotationScreenshotPicker : NSObject <SCContentSharingPickerObserver>
@property(nonatomic) napi_env env;
@property(nonatomic) napi_threadsafe_function completion;
@property(nonatomic, strong) SCContentSharingPickerConfiguration *previousConfiguration;
@property(nonatomic) BOOL capturing;
- (void)finish:(NSString *)error png:(NSData *)png displayID:(CGDirectDisplayID)displayID;
@end

static AnnotationScreenshotPicker *activeScreenshotPicker;

struct PickedScreenshot {
    NSString *error;
    NSData *png;
    CGDirectDisplayID displayID;
};

static void ReportScreenshot(napi_env env, napi_value callback, void *, void *data) {
    std::unique_ptr<PickedScreenshot> result(static_cast<PickedScreenshot *>(data));
    if (!env || !callback) return;
    napi_value receiver, args[3];
    napi_get_undefined(env, &receiver);
    napi_get_null(env, &args[0]);
    napi_get_null(env, &args[1]);
    if (result->png && napi_create_buffer_copy(env, result->png.length, result->png.bytes,
                                               nullptr, &args[1]) != napi_ok) {
        result->error = @"无法读取本次截图。";
        result->displayID = 0;
        napi_get_null(env, &args[1]);
    }
    if (result->error) napi_create_string_utf8(env, result->error.UTF8String, NAPI_AUTO_LENGTH, &args[0]);
    napi_create_uint32(env, result->displayID, &args[2]);
    napi_call_function(env, receiver, callback, 3, args, nullptr);
}

static void CleanupScreenshotPicker(void *data) {
    AnnotationScreenshotPicker *request = (__bridge AnnotationScreenshotPicker *)data;
    request.env = nullptr;
    [request finish:nil png:nil displayID:0];
}

@implementation AnnotationScreenshotPicker
- (void)finish:(NSString *)error png:(NSData *)png displayID:(CGDirectDisplayID)displayID {
    if (activeScreenshotPicker != self) return;
    SCContentSharingPicker *picker = SCContentSharingPicker.sharedPicker;
    [picker removeObserver:self];
    picker.active = NO;
    picker.defaultConfiguration = self.previousConfiguration;
    if (self.env) {
        napi_remove_env_cleanup_hook(self.env, CleanupScreenshotPicker, (__bridge void *)self);
        auto result = new PickedScreenshot{error, png, displayID};
        if (napi_call_threadsafe_function(self.completion, result, napi_tsfn_nonblocking) != napi_ok)
            delete result;
    }
    napi_release_threadsafe_function(self.completion, self.env ? napi_tsfn_release : napi_tsfn_abort);
    activeScreenshotPicker = nil;
}

- (void)contentSharingPicker:(SCContentSharingPicker *)picker didCancelForStream:(SCStream *)stream {
    if (stream) return;
    dispatch_async(dispatch_get_main_queue(), ^{
        [self finish:nil png:nil displayID:0];
    });
}

- (void)contentSharingPickerStartDidFailWithError:(NSError *)error {
    dispatch_async(dispatch_get_main_queue(), ^{
        [self finish:error.localizedDescription ?: @"无法打开系统屏幕选择器。" png:nil displayID:0];
    });
}

- (void)contentSharingPicker:(SCContentSharingPicker *)picker
        didUpdateWithFilter:(SCContentFilter *)filter forStream:(SCStream *)stream {
    if (stream) return;
    dispatch_async(dispatch_get_main_queue(), ^{
        if (activeScreenshotPicker != self || self.capturing) return;
        CGDirectDisplayID displayID = filter.includedDisplays.firstObject.displayID;
        CGSize size = filter.contentRect.size;
        CGFloat scale = filter.pointPixelScale;
        if (filter.style != SCShareableContentStyleDisplay || filter.includedDisplays.count != 1 ||
            !displayID || !(size.width > 0 && size.height > 0 && scale > 0)) {
            [self finish:@"请选择一个完整屏幕。" png:nil displayID:0];
            return;
        }
        self.capturing = YES;
        SCStreamConfiguration *config = [SCStreamConfiguration new];
        config.width = lround(size.width * scale);
        config.height = lround(size.height * scale);
        config.showsCursor = NO;
        // A submitted one-shot request has no stop method. On cancellation
        // drop late frames before encoding and never deliver a stale result.
        __weak AnnotationScreenshotPicker *weakRequest = self;
        [SCScreenshotManager captureImageWithFilter:filter configuration:config
            completionHandler:^(CGImageRef image, NSError *error) {
                @autoreleasepool {
                    AnnotationScreenshotPicker *request = weakRequest;
                    if (!request) return;
                    NSData *png = nil;
                    if (image && !error) {
                        NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithCGImage:image];
                        png = [bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                    }
                    dispatch_async(dispatch_get_main_queue(), ^{
                        if (png.length) [request finish:nil png:png displayID:displayID];
                        else [request finish:error.localizedDescription ?: @"本次截图失败。" png:nil displayID:0];
                    });
                }
            }];
    });
}
@end

static napi_value PickScreenshot(napi_env env, napi_callback_info info) {
    size_t count = 1;
    napi_value callback, result, label;
    napi_valuetype type;
    napi_get_boolean(env, false, &result);
    if (!NSThread.isMainThread || activeScreenshotPicker ||
        napi_get_cb_info(env, info, &count, &callback, nullptr, nullptr) != napi_ok || count != 1 ||
        napi_typeof(env, callback, &type) != napi_ok || type != napi_function) return result;
    SCContentSharingPicker *picker = SCContentSharingPicker.sharedPicker;
    if (!picker || picker.isActive) return result;
    napi_threadsafe_function completion;
    napi_create_string_utf8(env, "Annotation screenshot picker", NAPI_AUTO_LENGTH, &label);
    if (napi_create_threadsafe_function(env, callback, nullptr, label, 1, 1, nullptr, nullptr,
        nullptr, ReportScreenshot, &completion) != napi_ok) return result;
    AnnotationScreenshotPicker *request = [AnnotationScreenshotPicker new];
    request.env = env;
    request.completion = completion;
    if (napi_add_env_cleanup_hook(env, CleanupScreenshotPicker, (__bridge void *)request) != napi_ok) {
        napi_release_threadsafe_function(completion, napi_tsfn_abort);
        return result;
    }
    napi_unref_threadsafe_function(env, completion);
    activeScreenshotPicker = request;
    request.previousConfiguration = picker.defaultConfiguration;
    SCContentSharingPickerConfiguration *config = [SCContentSharingPickerConfiguration new];
    config.allowedPickerModes = SCContentSharingPickerModeSingleDisplay;
    config.allowsChangingSelectedContent = NO;
    picker.defaultConfiguration = config;
    [picker addObserver:request];
    picker.active = YES;
    [picker presentPickerUsingContentStyle:SCShareableContentStyleDisplay];
    napi_get_boolean(env, true, &result);
    return result;
}

static napi_value CancelPickScreenshot(napi_env env, napi_callback_info info) {
    napi_value result;
    bool cancel = NSThread.isMainThread && activeScreenshotPicker.env == env;
    if (cancel) [activeScreenshotPicker finish:nil png:nil displayID:0];
    napi_get_boolean(env, cancel, &result);
    return result;
}
