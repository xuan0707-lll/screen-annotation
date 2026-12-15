#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreImage/CoreImage.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <Vision/Vision.h>
#include <node_api.h>
#include <cmath>
#include <cstring>
#include <vector>
#include <algorithm>
#include <unistd.h>

typedef void (^CaptureCompletion)(NSError *);
static NSError *CaptureError(NSString *message) {
    return [NSError errorWithDomain:@"ScreenAnnotation" code:1 userInfo:@{NSLocalizedDescriptionKey:message}];
}

// A private sequence per id keeps a weak result (or a failed request) from
// terminating every other target. Destroying a sequence releases its tracker.
@interface AnnotationTracker : NSObject
@property(nonatomic, strong) VNSequenceRequestHandler *sequence;
@property(nonatomic, strong) VNTrackObjectRequest *request;
@property(nonatomic) BOOL lost;
@end

@implementation AnnotationTracker
- (NSDictionary *)locate:(NSDictionary *)target inFrame:(CVPixelBufferRef)image {
    NSString *identifier = target[@"id"];
    if (!self.lost && !self.request) {
        const CGRect box = CGRectIntersection(CGRectMake(0,0,1,1), CGRectMake(
            [target[@"x"] doubleValue], 1 - [target[@"y"] doubleValue] - [target[@"h"] doubleValue],
            [target[@"w"] doubleValue], [target[@"h"] doubleValue]));
        if (!CGRectIsEmpty(box) && box.size.width * CVPixelBufferGetWidth(image) >= 6 &&
            box.size.height * CVPixelBufferGetHeight(image) >= 6) {
            self.sequence = [VNSequenceRequestHandler new];
            self.request = [[VNTrackObjectRequest alloc] initWithDetectedObjectObservation:
                [VNDetectedObjectObservation observationWithBoundingBox:box]];
            self.request.trackingLevel = VNRequestTrackingLevelAccurate;
        }
    }
    VNTrackObjectRequest *request = self.request;
    if (request) {
        const CGRect last = request.inputObservation.boundingBox;
        const BOOL success = [self.sequence performRequests:@[request] onCVPixelBuffer:image error:nil];
        VNDetectedObjectObservation *next = success ? request.results.firstObject : nil;
        const CGRect box = next ? next.boundingBox : CGRectZero;
        // Reject discontinuous jumps, objects leaving the display and NaN
        // before publishing normalised positions to the renderer.
        const double w = box.size.width, h = box.size.height;
        if (next && next.confidence >= .50 && std::isfinite(w + h + box.origin.x + box.origin.y) &&
            CGRectContainsRect(CGRectMake(0,0,1,1),box) &&
            w > .55*last.size.width && w < 1.8*last.size.width &&
            h > .55*last.size.height && h < 1.8*last.size.height &&
            std::abs(CGRectGetMidX(box)-CGRectGetMidX(last)) <= std::max(.04,1.4*last.size.width) &&
            std::abs(CGRectGetMidY(box)-CGRectGetMidY(last)) <= std::max(.04,1.4*last.size.height)) {
            request.inputObservation = next;
            return @{@"id":identifier, @"x":@(box.origin.x), @"y":@(1 - CGRectGetMaxY(box)),
                     @"w":@(w), @"h":@(h)};
        }
    }
    // Don't silently re-seed on the background after an occlusion.
    self.lost = YES;
    self.sequence = nil;
    self.request = nil;
    return @{@"id":identifier, @"lost":@YES};
}
@end

@interface AnnotationCapture : NSObject <SCStreamOutput, SCStreamDelegate, AVCaptureAudioDataOutputSampleBufferDelegate>
@property(nonatomic, strong) SCStream *stream;
@property(nonatomic, strong) SCStreamConfiguration *configuration;
@property(nonatomic, strong) AVAssetWriterInput *microphone;
@property(atomic) BOOL narrationRequested;
@property(atomic, strong) AVCaptureSession *narrationSession;
@property(atomic, strong) AVCaptureAudioDataOutput *narrationOutput;
@property(nonatomic, strong) dispatch_queue_t micQueue;
@property(nonatomic) BOOL systemOutput;
@property(atomic) double micLevel;
@property(atomic) double levelHost;
@property(atomic) double writtenSeconds;
@property(nonatomic) uint32_t serial;
@property(nonatomic) CFTimeInterval sampledAt;
@property(nonatomic) uint32_t sourceWindow, mediaWindow;
@property(nonatomic) BOOL sourceChrome;
@property(nonatomic) BOOL paused;
@property(nonatomic) CMTime pauseTime;
@property(nonatomic) CMTime pauseOffset;
@property(nonatomic, strong) dispatch_queue_t queue;
@property(nonatomic, strong) dispatch_queue_t audioQueue;
@property(nonatomic, strong) dispatch_semaphore_t audioCapacity;
@property(nonatomic, strong) dispatch_queue_t previewQueue;
@property(nonatomic, strong) CIImage *pendingPreview;
@property(nonatomic) BOOL previewScheduled;
@property(nonatomic) dispatch_time_t nextPreview;
@property(nonatomic, strong) CIContext *previewContext;
@property(nonatomic, strong) CIContext *context;
@property(nonatomic, strong) NSData *jpeg;
@property(nonatomic, strong) NSArray *positions;
@property(nonatomic, strong) NSArray *targets;
@property(nonatomic, strong) dispatch_queue_t trackingQueue;
@property(nonatomic, strong) NSMutableDictionary<NSString *, AnnotationTracker *> *trackers;
@property(nonatomic, strong) CIImage *trackingSeed;
@property(nonatomic, strong) CIImage *pendingTrackingFrame;
@property(nonatomic, strong) NSError *streamError;
@property(nonatomic, strong) AVAssetWriter *writer;
@property(nonatomic, strong) AVAssetWriterInput *video;
@property(nonatomic, strong) AVAssetWriterInput *audio;
@property(nonatomic, strong) AVAssetWriterInputPixelBufferAdaptor *adaptor;
@property(nonatomic, strong) CIImage *marks;
@property(nonatomic, strong) CIImage *lastFrame;
@property(nonatomic, strong) dispatch_source_t duplicateFrameTimer;
@property(nonatomic) CMTime frameTime;
@property(nonatomic) CMTime frameHostTime;
@property(nonatomic) BOOL sessionStarted;
@property(atomic) BOOL running;
@property(atomic) BOOL cancelled;
@property(nonatomic) CMTime lastPreview;
@property(atomic) CMTime lastWritten;
@property(nonatomic) CMTime lastSubmitted;
@property(nonatomic) CMTime callbackEndedAt;
@property(nonatomic, strong) dispatch_queue_t videoQueue;
@property(nonatomic, strong) dispatch_semaphore_t videoCapacity;
@property(nonatomic) CMTime lastVoicePTS, lastSystemPTS;
@property(nonatomic) BOOL voiceFailed, systemFailed;
@property(atomic) uint32_t audioWarnings;
@property(nonatomic) CMTime writerReadyAt;
@property(nonatomic) CMTime startTime;
@property(nonatomic) CGRect region;
@property(nonatomic) size_t width;
@property(nonatomic) size_t height;
- (void)start:(CGDirectDisplayID)displayID audio:(BOOL)audio completion:(CaptureCompletion)completion;
- (void)finish:(CaptureCompletion)completion;
- (void)startNarration:(CaptureCompletion)completion;
- (void)stopNarration:(dispatch_block_t)completion;
- (void)closeNarration;
- (void)enqueueAudio:(CMSampleBufferRef)sample voice:(BOOL)voice offset:(CMTime)offset;
@end

@implementation AnnotationCapture
- (instancetype)init {
    if ((self = [super init])) {
        _queue = dispatch_queue_create("local.inspiration.annotation.capture",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_USER_INITIATED,0));
        _videoQueue=dispatch_queue_create("local.inspiration.annotation.video",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_USER_INITIATED,0));
        _videoCapacity=dispatch_semaphore_create(8);
        _lastSubmitted = _callbackEndedAt = kCMTimeInvalid;
        _audioQueue = dispatch_queue_create("local.inspiration.annotation.sound",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_USER_INITIATED,0));
        _audioCapacity = dispatch_semaphore_create(96);
        _micQueue = dispatch_queue_create("local.inspiration.annotation.narration", DISPATCH_QUEUE_SERIAL);
        _previewQueue = dispatch_queue_create("local.inspiration.annotation.preview", DISPATCH_QUEUE_SERIAL);
        _context = [CIContext contextWithOptions:@{kCIContextCacheIntermediates:@NO}];
        _previewContext = [CIContext contextWithOptions:@{kCIContextCacheIntermediates:@NO}];
        _lastPreview = kCMTimeInvalid;
        _lastWritten = kCMTimeInvalid;
        _lastVoicePTS = _lastSystemPTS = _writerReadyAt = kCMTimeInvalid;
        _trackingQueue = dispatch_queue_create("local.inspiration.annotation.tracking", DISPATCH_QUEUE_SERIAL);
        _trackers = [NSMutableDictionary new];
    }
    return self;
}

- (void)start:(CGDirectDisplayID)displayID audio:(BOOL)audio completion:(CaptureCompletion)completion {
    [SCShareableContent getShareableContentExcludingDesktopWindows:NO onScreenWindowsOnly:YES completionHandler:^(SCShareableContent *content, NSError *error) {
        if (self.cancelled) { completion(CaptureError(@"采集已取消。")); return; }
        if (error) { completion(error); return; }
        SCDisplay *display;
        for (SCDisplay *candidate in content.displays) {
            if (candidate.displayID == displayID) { display = candidate; break; }
        }
        if (!display) { completion(CaptureError(@"找不到当前显示器。")); return; }
        NSMutableArray *excluded = [NSMutableArray new];
        for (SCRunningApplication *application in content.applications) {
            if (application.processID == NSProcessInfo.processInfo.processIdentifier) [excluded addObject:application];
        }
        NSMutableArray *include = [NSMutableArray new];
        if (self.mediaWindow) for (SCWindow *w in content.windows) {
            if (w.windowID == self.mediaWindow && w.owningApplication.processID == getpid()) [include addObject:w];
        }
        SCContentFilter *filter = [[SCContentFilter alloc] initWithDisplay:display excludingApplications:excluded exceptingWindows:include];
        SCStreamConfiguration *configuration = [SCStreamConfiguration new];
        double scale = MIN(1.0, 1920.0 / MAX(display.width, display.height));
        self.width = configuration.width = MAX(2, (size_t)round(display.width * scale / 2) * 2);
        self.height = configuration.height = MAX(2, (size_t)round(display.height * scale / 2) * 2);
        configuration.minimumFrameInterval = CMTimeMake(1, 30);
        // The latest frame, Vision and preview may each retain a surface.
        // Leave room for the producer to deliver the next frame during startup.
        configuration.queueDepth = 6;
        configuration.pixelFormat = kCVPixelFormatType_32BGRA;
        configuration.colorSpaceName = kCGColorSpaceSRGB;
        configuration.showsCursor = NO;
        configuration.capturesAudio = audio;
        configuration.captureMicrophone = NO;
        configuration.excludesCurrentProcessAudio = !include.count;
        configuration.sampleRate = 48000;
        configuration.channelCount = 2;
        self.configuration = configuration;
        self.systemOutput = audio;
        self.stream = [[SCStream alloc] initWithFilter:filter configuration:configuration delegate:self];
        NSError *outputError;
        if (![self.stream addStreamOutput:self type:SCStreamOutputTypeScreen sampleHandlerQueue:self.queue error:&outputError] ||
            (audio && ![self.stream addStreamOutput:self type:SCStreamOutputTypeAudio sampleHandlerQueue:self.queue error:&outputError])) {
            self.stream = nil;
            completion(outputError ?: CaptureError(@"无法开始屏幕采集。"));
            return;
        }
        [self.stream startCaptureWithCompletionHandler:^(NSError *startError) {
            if (self.cancelled) {
                [self.stream stopCaptureWithCompletionHandler:^(__unused NSError *error) {}];
                self.stream = nil;
                completion(CaptureError(@"采集已取消。"));
                return;
            }
            self.running = !startError;
            if (startError) self.stream = nil;
            completion(startError);
        }];
    }];
}

- (void)stream:(SCStream *)stream didStopWithError:(NSError *)error {
    @synchronized (self) { self.streamError = error; }
    self.running = NO;
    self.narrationRequested=NO;
    [self stopNarration:nil];
}

// Run only on trackingQueue. Observations never hold the capture queue or
// the lock used by GetFrame. A replacement list invalidates in-flight output.
- (void)track:(CIImage *)frame targets:(NSArray *)targets {
    CVPixelBufferRef pixels = frame.pixelBuffer;
    if (!pixels || self.cancelled) return;
    NSMutableArray *results = [NSMutableArray arrayWithCapacity:targets.count];
    for (NSDictionary *target in targets) {
        NSString *identifier = target[@"id"];
        AnnotationTracker *tracker = self.trackers[identifier];
        if (!tracker) self.trackers[identifier] = tracker = [AnnotationTracker new];
        [results addObject:[tracker locate:target inFrame:pixels]];
    }
    @synchronized (self) {
        if (self.targets == targets && !self.cancelled) self.positions = results;
    }
}

// Called on the capture queue. A paused player can produce no more screen
// frames until playback resumes. Initialise new targets from the last real
// captured frame, before letting moving frames replace each other.
- (void)replaceTargets:(NSArray *)targets {
    @synchronized (self) {
        if ([targets isEqualToArray:self.targets]) return;
        self.targets = targets;
        self.positions = nil;
        self.pendingTrackingFrame = nil;
        self.trackingSeed = targets.count ? self.lastFrame : nil;
    }
    dispatch_async(self.trackingQueue, ^{
        @autoreleasepool {
            // Apply removals even if a later replacement has already arrived.
            // Undo followed immediately by redo must begin a new sequence.
            NSArray *identifiers = [targets valueForKey:@"id"];
            for (NSString *identifier in self.trackers.allKeys)
                if (![identifiers containsObject:identifier]) [self.trackers removeObjectForKey:identifier];
            CIImage *seed;
            @synchronized (self) {
                if (self.targets != targets) return;
                seed = self.trackingSeed;
                self.trackingSeed = nil;
            }
            if (seed) [self track:seed targets:targets];
        }
    });
}

// One in-flight frame and one replaceable pending frame. Never build a FIFO
// of old SCStream buffers while Vision is initialising or output is busy.
- (void)scheduleTracking:(CIImage *)frame {
    NSArray *targets = self.targets;
    if (!targets.count || self.cancelled) return;
    @synchronized (self) {
        const BOOL alreadyScheduled = self.pendingTrackingFrame != nil;
        self.pendingTrackingFrame = frame;
        if (alreadyScheduled) return;
    }
    dispatch_async(self.trackingQueue, ^{
        @autoreleasepool {
            CIImage *current;
            @synchronized (self) {
                if (self.targets != targets) return;
                current = self.pendingTrackingFrame;
                self.pendingTrackingFrame = nil;
            }
            if (current) [self track:current targets:targets];
        }
    });
}

// Keep the preview used for mark thumbnails off the A/V queue. During
// recording the desktop itself is visible through the transparent window.
// Always flush the latest frame, even when playback was just paused.
- (void)schedulePreview:(CIImage *)frame {
    @synchronized (self) {
        self.pendingPreview=frame;
        if (self.previewScheduled) return;
        self.previewScheduled=YES;
    }
    const BOOL recording = self.writer != nil;
    dispatch_after(recording ? self.nextPreview : DISPATCH_TIME_NOW, self.previewQueue, ^{
        @autoreleasepool {
            CIImage *current;
            @synchronized (self) {
                current=self.pendingPreview;
                self.pendingPreview=nil;
                self.previewScheduled=NO;
                self.nextPreview=dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC/12);
            }
            if (!current || self.cancelled) return;
            CGColorSpaceRef space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
            NSData *data=[self.previewContext JPEGRepresentationOfImage:current colorSpace:space options:@{}];
            CGColorSpaceRelease(space);
            if (data.length) @synchronized (self) { self.jpeg=data; self.serial++; }
        }
    });
}

// Copy into the encoder pool instead of retaining a screen-capture surface
// until the H.264 encoder releases it. The raw screen is already BGRA.
static bool CopyScreenPixels(CVPixelBufferRef src,CVPixelBufferRef dst,CGRect r) {
    if (!src || CVPixelBufferGetPixelFormatType(src)!=kCVPixelFormatType_32BGRA ||
        CVPixelBufferGetPixelFormatType(dst)!=kCVPixelFormatType_32BGRA ||
        !CGRectContainsRect(CGRectMake(0,0,CVPixelBufferGetWidth(src),CVPixelBufferGetHeight(src)),r) ||
        CVPixelBufferGetWidth(dst)!=r.size.width || CVPixelBufferGetHeight(dst)!=r.size.height ||
        CVPixelBufferLockBaseAddress(src,kCVPixelBufferLock_ReadOnly)!=kCVReturnSuccess) return false;
    bool copied=false;
    if (CVPixelBufferLockBaseAddress(dst,0)==kCVReturnSuccess) {
        const auto *from=(const uint8_t *)CVPixelBufferGetBaseAddress(src);
        auto *to=(uint8_t *)CVPixelBufferGetBaseAddress(dst);
        const auto inStride=CVPixelBufferGetBytesPerRow(src),outStride=CVPixelBufferGetBytesPerRow(dst);
        const auto rowBytes=CVPixelBufferGetWidth(dst)*4;
        if (from && to && inStride>=rowBytes+r.origin.x*4 && outStride>=rowBytes) {
            from+=(CVPixelBufferGetHeight(src)-(size_t)CGRectGetMaxY(r))*inStride+(size_t)r.origin.x*4;
            for (size_t row=0; row<CVPixelBufferGetHeight(dst); ++row)
                memcpy(to+row*outStride,from+row*inStride,rowBytes);
            copied=true;
        }
        CVPixelBufferUnlockBaseAddress(dst,0);
    }
    CVPixelBufferUnlockBaseAddress(src,kCVPixelBufferLock_ReadOnly);
    return copied;
}

- (void)writeFrame:(CIImage *)frame at:(CMTime)time {
    if (self.paused || self.cancelled || !self.writer || !CMTIME_IS_NUMERIC(time) ||
        (CMTIME_IS_VALID(self.writerReadyAt) && CMTimeCompare(time,self.writerReadyAt)<0)) return;
    time = CMTimeSubtract(time,self.pauseOffset);
    if (CMTIME_IS_VALID(self.lastSubmitted) && CMTimeCompare(time,self.lastSubmitted)<=0) return;
    if (!self.sessionStarted) {
        if (self.writer.status!=AVAssetWriterStatusWriting) return;
        [self.writer startSessionAtSourceTime:time];
        self.startTime = time;
        self.sessionStarted = YES;
    }
    // A slow encoder must never hold ScreenCaptureKit's surfaces or stall
    // the next sample. Bound the outstanding copies even under backpressure.
    if (dispatch_semaphore_wait(self.videoCapacity,DISPATCH_TIME_NOW)!=0) return;
    const CGRect region=self.region;
    auto pool=self.adaptor.pixelBufferPool;
    CVPixelBufferRef pixels=nullptr;
    if (!pool || CVPixelBufferPoolCreatePixelBuffer(nil,pool,&pixels)!=kCVReturnSuccess) {
        dispatch_semaphore_signal(self.videoCapacity);
        return;
    }
    self.lastSubmitted=time;
    CIImage *ink=self.marks;
    // The common path takes a single crop copy, even for a tracked mark.
    CIImage *fallback=CopyScreenPixels(frame.pixelBuffer,pixels,region) ? nil : frame;
    dispatch_async(self.videoQueue, ^{
      @autoreleasepool {
        CVPixelBufferRef blended=nullptr;
        @try {
            if (self.cancelled || self.writer.status!=AVAssetWriterStatusWriting) return;
            if (ink || fallback) {
                CIImage *base=fallback ?: [[CIImage imageWithCVPixelBuffer:pixels]
                    imageByApplyingTransform:CGAffineTransformMakeTranslation(region.origin.x,region.origin.y)];
                CIImage *image=ink ? [ink imageByCompositingOverImage:base] : base;
                image=[[image imageByCroppingToRect:region]
                    imageByApplyingTransform:CGAffineTransformMakeTranslation(-region.origin.x,-region.origin.y)];
                if (CVPixelBufferPoolCreatePixelBuffer(nil,self.adaptor.pixelBufferPool,&blended)!=kCVReturnSuccess) return;
                CGColorSpaceRef space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
                @try { [self.context render:image toCVPixelBuffer:blended bounds:image.extent colorSpace:space]; }
                @finally { CGColorSpaceRelease(space); }
            }
            // Wait only on the encoder lane, never on the input/UI thread.
            for (int retry=0;retry<45 && !self.video.readyForMoreMediaData;retry++) {
                if (self.cancelled || self.writer.status!=AVAssetWriterStatusWriting) return;
                usleep(2000);
            }
            if (!self.cancelled && self.video.readyForMoreMediaData &&
                [self.adaptor appendPixelBuffer:blended ?: pixels withPresentationTime:time]) {
                self.lastWritten=time;
                self.writtenSeconds=CMTimeGetSeconds(CMTimeSubtract(time,self.startTime));
            }
        } @catch (NSException *exception) {
            @synchronized (self) { self.streamError=CaptureError(@"录屏编码中断，正在保存已录部分。"); }
        } @finally {
            if (blended) CVPixelBufferRelease(blended);
            CVPixelBufferRelease(pixels);
            dispatch_semaphore_signal(self.videoCapacity);
        }
      }
    });
}

// Audio converters may stall on their very first packet. Their input queue
// is bounded and never waits on the capture queue. The queue is drained before
// we release either input or mark the writer finished.
- (void)appendAudio:(CMSampleBufferRef)sample voice:(BOOL)voice offset:(CMTime)pauseOffset {
    AVAssetWriterInput *input=voice ? self.microphone : self.audio;
    if (self.cancelled || !CMSampleBufferIsValid(sample) || !input || self.writer.status != AVAssetWriterStatusWriting ||
        (voice ? self.voiceFailed : self.systemFailed)) return;
    // The writer has AAC output settings, so it can only take real PCM.
    // Device switches and stream boundaries can deliver a marker without
    // data or a sample with a different codec. Never feed either to AVF.
    auto format = CMSampleBufferGetFormatDescription(sample);
    if (!format || CMFormatDescriptionGetMediaType(format) != kCMMediaType_Audio ||
        CMFormatDescriptionGetMediaSubType(format) != kAudioFormatLinearPCM ||
        CMSampleBufferGetNumSamples(sample) <= 0) return;
    CMBlockBufferRef block = CMSampleBufferGetDataBuffer(sample);
    const auto *asbd = CMAudioFormatDescriptionGetStreamBasicDescription(format);
    if (!block || !CMBlockBufferGetDataLength(block) || !asbd || asbd->mFormatID != kAudioFormatLinearPCM ||
        !asbd->mBytesPerFrame || !asbd->mChannelsPerFrame || !(asbd->mSampleRate > 0)) return;
    const CMTime time = CMTimeSubtract(CMSampleBufferGetPresentationTimeStamp(sample),pauseOffset);
    const CMTime previous = voice ? self.lastVoicePTS : self.lastSystemPTS;
    if (!CMTIME_IS_NUMERIC(time) || CMTimeCompare(time,self.startTime) < 0 ||
        (CMTIME_IS_VALID(previous) && CMTimeCompare(time,previous) <= 0)) return;
    if (voice) {
        size_t bytes = 0;
        char *buffer = nullptr;
        if (CMBlockBufferGetDataPointer(block,0,&bytes,nullptr,&buffer)==kCMBlockBufferNoErr && buffer) {
            double peak = 0;
            if ((asbd->mFormatFlags & kAudioFormatFlagIsFloat) && asbd->mBitsPerChannel == 32) {
                for(size_t i=0;i<bytes/4;i++) peak=std::max(peak,std::abs((double)((const float*)buffer)[i]));
            } else if (asbd->mBitsPerChannel == 16) {
                for(size_t i=0;i<bytes/2;i++) peak=std::max(peak,std::abs((double)((const int16_t*)buffer)[i])/32768.0);
            }
            self.micLevel=std::max(self.micLevel*.87,std::min(1.0,sqrt(peak*2.4)));
            self.levelHost=CFAbsoluteTimeGetCurrent();
        }
    }
    if (!input.readyForMoreMediaData) return;
    // No copy or timestamp-array allocation during uninterrupted recording.
    CMSampleBufferRef adjusted = nullptr;
    if (CMTimeCompare(pauseOffset,kCMTimeZero) != 0) {
        CMItemCount count = 0;
        if (CMSampleBufferGetSampleTimingInfoArray(sample,0,nullptr,&count) != noErr || count <= 0) return;
        std::vector<CMSampleTimingInfo> timing((size_t)count);
        if (CMSampleBufferGetSampleTimingInfoArray(sample,count,timing.data(),nullptr) != noErr) return;
        for (CMSampleTimingInfo &entry : timing) {
            if (CMTIME_IS_VALID(entry.presentationTimeStamp))
                entry.presentationTimeStamp = CMTimeSubtract(entry.presentationTimeStamp,pauseOffset);
            if (CMTIME_IS_VALID(entry.decodeTimeStamp))
                entry.decodeTimeStamp = CMTimeSubtract(entry.decodeTimeStamp,pauseOffset);
        }
        if (CMSampleBufferCreateCopyWithNewTiming(kCFAllocatorDefault,sample,count,timing.data(),&adjusted) != noErr) return;
    }
    @try {
        if ([input appendSampleBuffer:adjusted ?: sample]) {
            if (voice) self.lastVoicePTS=time;
            else self.lastSystemPTS=time;
        } else @synchronized (self) { self.audioWarnings |= voice ? 1u : 2u; }
    } @catch (NSException *exception) {
        // A driver may change format between validation and AVFoundation.
        // Retire only this input, keeping the video and the other sound track.
        if (voice) self.voiceFailed=YES;
        else self.systemFailed=YES;
        @synchronized (self) { self.audioWarnings |= voice ? 1u : 2u; }
        NSLog(@"屏幕批注：%@音轨写入中断 (%@)", voice ? @"麦克风" : @"系统",exception.name);
    } @finally {
        if (adjusted) CFRelease(adjusted);
    }
}

// The microphone belongs to the recording, never to replayd or the screen
// preview. Run blocking device calls away from the UI and sample queues.
// Only micQueue creates or tears down the session. Late data from a previous
// session is rejected by output identity, including across pause/resume.
- (NSError *)openNarration {
    if (self.narrationSession.isRunning) return nil;
    if (self.narrationSession) [self closeNarration];
    if ([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio] != AVAuthorizationStatusAuthorized)
        return CaptureError(@"请允许使用麦克风，或关闭麦克风后录制。");
    @try {
        AVCaptureDevice *device=[AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio];
        if (!device) return CaptureError(@"未找到麦克风。");
        NSError *error=nil;
        AVCaptureDeviceInput *input=[AVCaptureDeviceInput deviceInputWithDevice:device error:&error];
        if (!input) return error ?: CaptureError(@"无法打开麦克风。");
        AVCaptureSession *session=[AVCaptureSession new];
        AVCaptureAudioDataOutput *output=[AVCaptureAudioDataOutput new];
        output.audioSettings=@{AVFormatIDKey:@(kAudioFormatLinearPCM),AVLinearPCMBitDepthKey:@16,
            AVLinearPCMIsFloatKey:@NO, AVLinearPCMIsBigEndianKey:@NO, AVLinearPCMIsNonInterleaved:@NO,
            AVNumberOfChannelsKey:@1, AVSampleRateKey:@48000};
        if (![session canAddInput:input]) return CaptureError(@"无法添加麦克风输入。");
        [session addInput:input];
        if (![session canAddOutput:output]) return CaptureError(@"无法建立讲解音轨。");
        [session addOutput:output];
        self.narrationSession=session;
        self.narrationOutput=output;
        [output setSampleBufferDelegate:self queue:self.queue];
        [session startRunning];
        if (session.isRunning) return nil;
    } @catch (NSException *exception) {
        NSLog(@"屏幕批注：麦克风初始化未完成 (%@)",exception.name);
    }
    [self closeNarration];
    return CaptureError(@"无法启动麦克风，请检查输入设备。");
}

- (void)closeNarration {
    AVCaptureSession *session=self.narrationSession;
    AVCaptureAudioDataOutput *output=self.narrationOutput;
    self.narrationOutput=nil;
    [output setSampleBufferDelegate:nil queue:NULL];
    if (session.isRunning) [session stopRunning];
    if (output) [session removeOutput:output];
    for (AVCaptureInput *input in session.inputs) [session removeInput:input];
    self.narrationSession=nil;
    self.micLevel=0;
    self.levelHost=0;
}

- (void)startNarration:(CaptureCompletion)completion {
    dispatch_async(self.micQueue, ^{
        NSError *error=nil;
        if (self.narrationRequested && self.running && !self.cancelled) error=[self openNarration];
        if (error || self.cancelled || !self.running || !self.narrationRequested) {
            [self closeNarration];
            if (!error) error=CaptureError(@"录制已结束。");
        }
        dispatch_async(self.queue, ^{ completion(error); });
    });
}

- (void)stopNarration:(dispatch_block_t)completion {
    dispatch_async(self.micQueue, ^{
        [self closeNarration];
        if (completion) dispatch_async(self.queue, completion);
    });
}

- (void)captureOutput:(AVCaptureOutput *)output didOutputSampleBuffer:(CMSampleBufferRef)sample
       fromConnection:(AVCaptureConnection *)connection {
    if (self.cancelled || !self.sessionStarted || self.paused || !self.microphone ||
        !self.narrationRequested || !sample || !CMSampleBufferIsValid(sample) ||
        !CMSampleBufferDataIsReady(sample)) return;
    AVCaptureSession *session=self.narrationSession;
    if (!session || output!=self.narrationOutput) return;
    // AVCapture supplies its own clock. Convert each packet to the host
    // timeline used by screen frames before subtracting paused duration.
    CMClockRef clock=session.synchronizationClock;
    if (!clock) return;
    CMTime pts=CMSampleBufferGetPresentationTimeStamp(sample);
    CMTime host=CMSyncConvertTime(pts, clock, CMClockGetHostTimeClock());
    if (!CMTIME_IS_NUMERIC(host) || !CMTIME_IS_NUMERIC(pts)) return;
    CMTime offset=CMTimeAdd(self.pauseOffset,CMTimeSubtract(pts,host));
    [self enqueueAudio:sample voice:YES offset:offset];
}

- (void)enqueueAudio:(CMSampleBufferRef)sample voice:(BOOL)voice offset:(CMTime)offset {
    if (dispatch_semaphore_wait(self.audioCapacity,DISPATCH_TIME_NOW)!=0) {
        @synchronized (self) { self.audioWarnings |= voice ? 1u : 2u; }
        return;
    }
    CFRetain(sample);
    dispatch_async(self.audioQueue, ^{
        @autoreleasepool {
            @try {
                [self appendAudio:sample voice:voice offset:offset];
            } @finally {
                CFRelease(sample);
                dispatch_semaphore_signal(self.audioCapacity);
            }
        }
    });
}

- (void)stream:(SCStream *)stream didOutputSampleBuffer:(CMSampleBufferRef)sample ofType:(SCStreamOutputType)type {
    if (self.cancelled || !sample || !CMSampleBufferIsValid(sample) || !CMSampleBufferDataIsReady(sample)) return;
    // SCK carries system sound only. Synthetic writer tests supply PCM packets
    // directly without creating a capture device.
#ifndef ANNOTATION_MEDIA_TEST
    if (type == SCStreamOutputTypeMicrophone) return;
#endif
    if (type == SCStreamOutputTypeAudio || type == SCStreamOutputTypeMicrophone) {
        const BOOL voice = type == SCStreamOutputTypeMicrophone;
        if (self.paused || !self.sessionStarted || !(voice ? self.microphone : self.audio)) return;
        const CMTime offset=self.pauseOffset;
        [self enqueueAudio:sample voice:voice offset:offset];
        return;
    }
    if (type != SCStreamOutputTypeScreen) return;
    CVPixelBufferRef pixelBuffer = CMSampleBufferGetImageBuffer(sample);
    if (!pixelBuffer) return;
    NSArray *attachments = (__bridge NSArray *)CMSampleBufferGetSampleAttachmentsArray(sample, false);
    NSNumber *status = [attachments.firstObject objectForKey:SCStreamFrameInfoStatus];
    if (status && status.integerValue != SCFrameStatusComplete) return;
    CMTime time = CMSampleBufferGetPresentationTimeStamp(sample);
    CIImage *frame = [CIImage imageWithCVPixelBuffer:pixelBuffer];
    self.lastFrame = frame;
    self.frameTime = time;
    self.frameHostTime = CMClockGetTime(CMClockGetHostTimeClock());
    [self scheduleTracking:frame];
    [self writeFrame:frame at:time];
    if (self.writer || !CMTIME_IS_VALID(self.lastPreview) || CMTimeGetSeconds(CMTimeSubtract(time, self.lastPreview)) >= 0.030) {
        self.lastPreview = time;
        [self schedulePreview:frame];
    }
    self.callbackEndedAt=CMClockGetTime(CMClockGetHostTimeClock());
}

- (void)record:(NSURL *)url audio:(BOOL)audio mic:(BOOL)mic region:(CGRect)region completion:(CaptureCompletion)completion {
    NSError *error = nil;
    if (audio && !self.systemOutput) {
        if (![self.stream addStreamOutput:self type:SCStreamOutputTypeAudio sampleHandlerQueue:self.queue error:&error]) {
            completion(error ?: CaptureError(@"无法建立系统声音轨道。")); return;
        }
        self.systemOutput=YES;
    }
    self.configuration.capturesAudio = audio;
    self.narrationRequested=mic;
    self.writtenSeconds = 0;
    self.micLevel = 0;
    // Keep the pointer in recorded demonstrations, never in screenshots.
    self.configuration.showsCursor=YES;
    // Audio device activation can take over a second. Prepare the encoder
    // concurrently and keep draining SCStream while both are warming up.
    dispatch_group_t configured=dispatch_group_create();
    dispatch_group_enter(configured);
    __block NSError *configError=nil, *micError=nil;
    if (mic) {
        dispatch_group_enter(configured);
        [self startNarration:^(NSError *failure) {
            micError=failure;
            dispatch_group_leave(configured);
        }];
    }
    [self.stream updateConfiguration:self.configuration completionHandler:^(NSError *failure) {
        configError=failure;
        dispatch_group_leave(configured);
    }];
    [self buildWriter:url audio:audio mic:mic region:region configured:configured
          failure:^NSError *{ return configError ?: micError; } completion:^(NSError *problem) {
        if (!problem) { completion(nil); return; }
        self.narrationRequested=NO;
        [self stopNarration:^{
            SCStream *stream=self.stream;
            if (!stream || !self.running || self.cancelled || self.writer) { completion(problem); return; }
            self.configuration.capturesAudio=NO;
            self.configuration.showsCursor=NO;
            [stream updateConfiguration:self.configuration completionHandler:^(NSError *resetError) {
                if (resetError) @synchronized(self){self.streamError=resetError;}
                completion(problem);
            }];
        }];
    }];
}

- (void)prepareWriter:(NSURL *)url audio:(BOOL)audio mic:(BOOL)mic region:(CGRect)region completion:(CaptureCompletion)completion {
    [self buildWriter:url audio:audio mic:mic region:region configured:dispatch_group_create()
          failure:^NSError *{ return nil; } completion:completion];
}

- (void)buildWriter:(NSURL *)url audio:(BOOL)audio mic:(BOOL)mic region:(CGRect)region
         configured:(dispatch_group_t)configured failure:(NSError *(^)(void))failure completion:(CaptureCompletion)completion {
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0), ^{
      @autoreleasepool {
        CaptureCompletion abort=^(NSError *error){
            dispatch_group_notify(configured,self.queue,^{ completion(error); });
        };
        if (self.cancelled || !self.running) { abort(CaptureError(@"实时采集尚未准备好。")); return; }
        NSError *error;
        AVAssetWriter *writer = [[AVAssetWriter alloc] initWithURL:url fileType:AVFileTypeMPEG4 error:&error];
        if (!writer) { abort(error ?: CaptureError(@"无法创建视频文件。")); return; }
        NSInteger width = (NSInteger)region.size.width, height = (NSInteger)region.size.height;
        AVAssetWriterInput *video = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:@{
            AVVideoCodecKey:AVVideoCodecTypeH264, AVVideoWidthKey:@(width), AVVideoHeightKey:@(height),
            AVVideoCompressionPropertiesKey:@{AVVideoAverageBitRateKey:@(MAX(1500000L, width * height * 4)),
                AVVideoExpectedSourceFrameRateKey:@30,AVVideoAllowFrameReorderingKey:@NO,
                AVVideoMaxKeyFrameIntervalKey:@60}
        }];
        video.expectsMediaDataInRealTime = YES;
        if (![writer canAddInput:video]) { abort(CaptureError(@"无法建立视频编码器。")); return; }
        [writer addInput:video];
        AVAssetWriterInput *sound = nil;
        if (audio) {
            sound = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio outputSettings:@{
                AVFormatIDKey:@(kAudioFormatMPEG4AAC), AVSampleRateKey:@48000, AVNumberOfChannelsKey:@2, AVEncoderBitRateKey:@128000
            }];
            sound.expectsMediaDataInRealTime = YES;
            if (![writer canAddInput:sound]) { abort(CaptureError(@"无法建立系统声音编码器。")); return; }
            [writer addInput:sound];
        }
        AVAssetWriterInput *voice = nil;
        if (mic) {
            voice = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio outputSettings:@{
                AVFormatIDKey:@(kAudioFormatMPEG4AAC), AVSampleRateKey:@48000, AVNumberOfChannelsKey:@1, AVEncoderBitRateKey:@96000
            }];
            voice.expectsMediaDataInRealTime = YES;
            if (![writer canAddInput:voice]) { abort(CaptureError(@"无法写入麦克风音轨。")); return; }
            [writer addInput:voice];
        }
        AVAssetWriterInputPixelBufferAdaptor *adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:video
            sourcePixelBufferAttributes:@{(id)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32BGRA),
            (id)kCVPixelBufferWidthKey:@(width), (id)kCVPixelBufferHeightKey:@(height), (id)kCVPixelBufferIOSurfacePropertiesKey:@{}}];
        if (![writer startWriting]) { abort(writer.error ?: CaptureError(@"无法写入录屏文件。")); return; }
        dispatch_group_notify(configured,self.queue,^{
            NSError *problem = failure();
            if (problem || self.writer || !self.running || self.cancelled) {
                if (writer.status == AVAssetWriterStatusWriting) [writer cancelWriting];
                completion(problem ?: CaptureError(@"录制已取消。"));
                return;
            }
            self.region = region;
            self.writer = writer;
            self.video = video;
            self.audio = sound;
            self.microphone = voice;
            self.paused = NO;
            self.pauseOffset = kCMTimeZero;
            self.adaptor = adaptor;
            self.lastSystemPTS = self.lastVoicePTS = kCMTimeInvalid;
            self.systemFailed = self.voiceFailed = NO;
            self.audioWarnings = 0;
            self.sessionStarted = NO;
            self.lastWritten = self.lastSubmitted = kCMTimeInvalid;
            // Backlogged frames from before the microphone became ready must
            // not be used as the start of the movie or its timeline.
            self.writerReadyAt = self.stream ? CMClockGetTime(CMClockGetHostTimeClock()) : kCMTimeInvalid;
            if (self.stream && self.lastFrame && CMTIME_IS_NUMERIC(self.frameHostTime)) {
                const CMTime age=CMTimeSubtract(self.writerReadyAt,self.frameHostTime);
                self.writerReadyAt=CMTimeAdd(self.frameTime,age);
                [self writeFrame:self.lastFrame at:self.writerReadyAt];
            }
            dispatch_source_t timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, self.queue);
            self.duplicateFrameTimer = timer;
            dispatch_source_set_timer(timer, dispatch_time(DISPATCH_TIME_NOW, 150 * NSEC_PER_MSEC),
                                      120 * NSEC_PER_MSEC, 15 * NSEC_PER_MSEC);
            __weak AnnotationCapture *weakSelf = self;
            dispatch_source_set_event_handler(timer, ^{
                AnnotationCapture *capture = weakSelf;
                if (!capture.lastFrame) return;
                CMTime elapsed = CMTimeSubtract(CMClockGetTime(CMClockGetHostTimeClock()), capture.frameHostTime);
                // A long callback is not an idle desktop. Never timestamp an
                // old duplicate ahead of the real frames queued behind it.
                CMTime idle=CMTimeSubtract(CMClockGetTime(CMClockGetHostTimeClock()),capture.callbackEndedAt);
                if (CMTimeGetSeconds(idle)>=0.15 && CMTimeGetSeconds(elapsed)>=0.15)
                    [capture writeFrame:capture.lastFrame at:CMTimeAdd(capture.frameTime, elapsed)];
            });
            dispatch_resume(timer);
            completion(nil);
        });
      }
    });
}

- (void)pause:(BOOL)paused completion:(CaptureCompletion)completion {
    dispatch_async(self.queue, ^{
        if (!self.writer) { completion(CaptureError(@"当前没有录屏。")); return; }
        if (paused == self.paused) { completion(nil); return; }
        if (paused) {
            self.paused = YES;
            self.pauseTime = CMClockGetTime(CMClockGetHostTimeClock());
            BOOL mic=self.narrationRequested;
            if (mic) [self stopNarration:^{ completion(nil); }];
            dispatch_sync(self.videoQueue, ^{});
            if (!mic) completion(nil);
            return;
        }
        CaptureCompletion resume=^(NSError *error) {
            if (error || self.cancelled || !self.writer || !self.running) {
                completion(error ?: CaptureError(@"录制已结束。")); return;
            }
            CMTime now=CMClockGetTime(CMClockGetHostTimeClock());
            self.pauseOffset=CMTimeAdd(self.pauseOffset,CMTimeSubtract(now,self.pauseTime));
            self.paused=NO;
            completion(nil);
        };
        if (self.narrationRequested) [self startNarration:resume];
        else resume(nil);
    });
}

// Only on the capture queue. Disarm every input before AVFoundation can
// change state, including an emergency exit while the mic is still draining.
- (void)detachWriter {
    if (self.duplicateFrameTimer) dispatch_source_cancel(self.duplicateFrameTimer);
    self.duplicateFrameTimer = nil;
    self.sessionStarted = NO;
    dispatch_sync(self.audioQueue, ^{});
    dispatch_sync(self.videoQueue, ^{});
    self.video = nil;
    self.audio = nil;
    self.microphone = nil;
    self.adaptor = nil;
    self.writer = nil;
}

- (void)cancelRecording {
    self.narrationRequested=NO;
    [self stopNarration:nil];
    AVAssetWriter *writer = self.writer;
    [self detachWriter];
    if (writer.status == AVAssetWriterStatusWriting) [writer cancelWriting];
}

- (void)finish:(CaptureCompletion)completion {
    dispatch_async(self.queue, ^{
        AVAssetWriter *writer = self.writer;
        // Closing the microphone must not depend on MP4 encoding or its result.
        BOOL waitForMic=self.narrationRequested;
        self.narrationRequested=NO;
        if (waitForMic) [self stopNarration:nil];
        CaptureCompletion finished=^(NSError *error) {
            if (waitForMic) dispatch_async(self.micQueue, ^{ completion(error); });
            else completion(error);
        };
        if (!writer) { finished(CaptureError(@"当前没有录屏。")); return; }
        AVAssetWriterInput *video = self.video;
        AVAssetWriterInput *audio = self.audio;
        AVAssetWriterInput *voice = self.microphone;
        [self detachWriter];
        BOOL hasVideo = CMTIME_IS_VALID(self.lastWritten);
        if (voice && !CMTIME_IS_VALID(self.lastVoicePTS)) self.audioWarnings |= 1u;
        if (audio && !CMTIME_IS_VALID(self.lastSystemPTS)) self.audioWarnings |= 2u;
        self.configuration.capturesAudio = NO;
        self.configuration.showsCursor = NO;
        // JS ends this stream immediately after finish. Do not race a new
        // ScreenCaptureKit configuration against stopCapture.
        if (!hasVideo || writer.status != AVAssetWriterStatusWriting) {
            if (writer.status == AVAssetWriterStatusWriting) [writer cancelWriting];
            finished(writer.error ?: CaptureError(@"还没有录到画面，请稍等一会再停止。"));
            return;
        }
        @try {
            [video markAsFinished];
            [audio markAsFinished];
            [voice markAsFinished];
            [writer finishWritingWithCompletionHandler:^{
                finished(writer.status == AVAssetWriterStatusCompleted ? nil : (writer.error ?: CaptureError(@"无法完成录屏文件。")));
            }];
        } @catch (NSException *exception) {
            finished(writer.error ?: CaptureError(@"视频写入异常，已保留临时文件。"));
        }
    });
}
@end

#ifndef ANNOTATION_MEDIA_TEST
static AnnotationCapture *activeCapture;
static void CompleteJS(napi_env env, napi_value callback, void *, void *data) {
    NSString *error = (__bridge_transfer NSString *)data;
    if (!env) return;
    napi_value receiver, result;
    napi_get_undefined(env, &receiver);
    if (error) napi_create_string_utf8(env, error.UTF8String, NAPI_AUTO_LENGTH, &result);
    else napi_get_null(env, &result);
    napi_call_function(env, receiver, callback, 1, &result, nullptr);
}

static CaptureCompletion Completion(napi_env env, napi_value callback) {
    napi_threadsafe_function function;
    napi_value name;
    napi_create_string_utf8(env, "Screen capture", NAPI_AUTO_LENGTH, &name);
    if (napi_create_threadsafe_function(env, callback, nullptr, name, 0, 1, nullptr, nullptr, nullptr, CompleteJS, &function) != napi_ok) return nil;
    return ^(NSError *error) {
        void *message = error ? (__bridge_retained void *)error.localizedDescription : nullptr;
        if (napi_call_threadsafe_function(function, message, napi_tsfn_nonblocking) != napi_ok && message) CFRelease((CFTypeRef)message);
        napi_release_threadsafe_function(function, napi_tsfn_release);
    };
}

static NSData *DataArgument(napi_env env, napi_value argument) {
    void *bytes;
    size_t length;
    if (napi_get_buffer_info(env, argument, &bytes, &length) != napi_ok) return nil;
    return [NSData dataWithBytes:bytes length:length];
}

static double Number(napi_env env, napi_value value) {
    double result = 0;
    napi_get_value_double(env, value, &result);
    return result;
}

static napi_value StartCapture(napi_env env, napi_callback_info info) {
    size_t count = 4;
    napi_value args[4];
    napi_get_cb_info(env, info, &count, args, nullptr, nullptr);
    if (count != 3 && count != 4) return nullptr;
    CaptureCompletion completion = Completion(env, args[count-1]);
    if (!completion) return nullptr;
    if (activeCapture) { completion(CaptureError(@"已有实时采集。")); return nullptr; }
    bool audio = false;
    napi_get_value_bool(env, args[1], &audio);
    activeCapture = [AnnotationCapture new];
    if(count==4) activeCapture.mediaWindow = (uint32_t)Number(env,args[2]);
    [activeCapture start:(CGDirectDisplayID)Number(env, args[0]) audio:audio completion:completion];
    return nullptr;
}

static napi_value StopCapture(napi_env env, napi_callback_info info) {
    AnnotationCapture *capture = activeCapture;
    activeCapture = nil;
    capture.cancelled = YES;
    capture.narrationRequested = NO;
    [capture stopNarration:nil];
    SCStream *stream = capture.stream;
    if (capture.running) {
        capture.stream = nil;
        [stream stopCaptureWithCompletionHandler:^(NSError *error) {
            // Keep the stream alive through the asynchronous stop callback.
            if (error) NSLog(@"屏幕批注：已请求结束采集 (%ld)", (long)error.code);
            [stream removeStreamOutput:capture type:SCStreamOutputTypeScreen error:nil];
            if (capture.systemOutput) [stream removeStreamOutput:capture type:SCStreamOutputTypeAudio error:nil];
        }];
    }
    dispatch_async(capture ? capture.queue : dispatch_get_main_queue(), ^{
        [capture cancelRecording];
    });
    return nullptr;
}

// Only a numeric, session-local window id leaves native code. No title, text or app name.
static uint32_t SourceWindow(napi_env env,napi_value handle, AnnotationCapture *capture) {
    const CFAbsoluteTime now = CFAbsoluteTimeGetCurrent();
    if (now-capture.sampledAt < .095) return capture.sourceWindow;
    capture.sampledAt=now;
    void *ptr=nullptr, *raw=nullptr;
    size_t length=0;
    if (!handle || napi_get_buffer_info(env,handle,&ptr,&length)!=napi_ok || length!=sizeof(raw)) return 0;
    memcpy(&raw,ptr,sizeof(raw));
    NSWindow *editor=((__bridge NSView *)raw).window;
    if (!editor || editor.windowNumber<=0) return 0;
    CGRect bounds=CGDisplayBounds((CGDirectDisplayID)[editor.screen.deviceDescription[@"NSScreenNumber"] unsignedIntValue]);
    NSArray *windows=CFBridgingRelease(CGWindowListCopyWindowInfo(
        kCGWindowListOptionOnScreenBelowWindow|kCGWindowListExcludeDesktopElements,(CGWindowID)editor.windowNumber));
    uint32_t result=0;
    capture.sourceChrome=NO;
    for(NSDictionary *entry in windows) {
        if (([entry[(__bridge NSString *)kCGWindowOwnerPID] intValue]==getpid() &&
            [entry[(__bridge NSString *)kCGWindowNumber] unsignedIntValue]!=capture.mediaWindow) ||
            [entry[(__bridge NSString *)kCGWindowLayer] intValue]!=0 ||
            [entry[(__bridge NSString *)kCGWindowAlpha] doubleValue]<=0) continue;
        CGRect rect;
        if(!CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)entry[(__bridge NSString *)kCGWindowBounds], &rect))continue;
        rect=CGRectIntersection(rect,bounds);
        if(CGRectIsNull(rect)||rect.size.width<130||rect.size.height<85)continue;
        result=[entry[(__bridge NSString *)kCGWindowNumber] unsignedIntValue];
        const auto pid=[entry[(__bridge NSString *)kCGWindowOwnerPID] intValue];
        NSRunningApplication *owner=[NSRunningApplication runningApplicationWithProcessIdentifier:pid];
        capture.sourceChrome=owner.active && [owner.bundleIdentifier isEqualToString:@"com.google.Chrome"];
        break;
    }
    capture.sourceWindow=result;
    return result;
}
static napi_value GetFrame(napi_env env, napi_callback_info info) {
    AnnotationCapture *capture = activeCapture;
    if (!capture) return nullptr;
    size_t count=3;
    napi_value args[3] = {};
    napi_get_cb_info(env,info,&count,args,nullptr,nullptr);
    NSData *frame;
    NSError *error;
    NSArray *positions;
    uint32_t serial;
    @synchronized (capture) { serial=capture.serial; frame = capture.jpeg; positions = capture.positions; error = capture.streamError; }
    if (error) {
        napi_throw_error(env, nullptr, error.localizedDescription.UTF8String);
        return nullptr;
    }
    if (!frame) return nullptr;
    uint32_t source=SourceWindow(env,args[0],capture);
    uint32_t previousSerial=0, previousSource=0;
    // A context change requires a new image even if the captured bits are identical.
    // Omit only the image when idle. Timers, mic levels and tracking still advance.
    const bool sameFrame=count>=3 &&
        napi_get_value_uint32(env,args[1],&previousSerial)==napi_ok && previousSerial==serial &&
        napi_get_value_uint32(env,args[2],&previousSource)==napi_ok && previousSource==source;
    napi_value result, jpeg, tracking;
    napi_create_object(env, &result);
    if (sameFrame) {
        napi_get_null(env,&jpeg);
    } else {
        // V8 owns an exact-sized backing store. Never expose NSData storage to
        // Electron's sandbox or serialize the image as a base64 string.
        napi_value bytes;
        void *destination=nullptr;
        if (napi_create_arraybuffer(env,frame.length,&destination,&bytes)!=napi_ok ||
            napi_create_typedarray(env,napi_uint8_array,frame.length,bytes,0,&jpeg)!=napi_ok) {
            napi_throw_error(env,nullptr,"无法分配实时画面所需的内存。");
            return nullptr;
        }
        memcpy(destination,frame.bytes,frame.length);
    }
    if (positions.count) {
        NSData *json = [NSJSONSerialization dataWithJSONObject:positions options:0 error:nil];
        napi_create_string_utf8(env, (const char *)json.bytes, json.length, &tracking);
    } else {
        napi_create_string_utf8(env,"[]",2,&tracking);
    }
    napi_set_named_property(env, result, "jpeg", jpeg);
    napi_set_named_property(env, result, "tracking", tracking);
    napi_value level, elapsed, context, generation;
    napi_create_double(env,CFAbsoluteTimeGetCurrent()-capture.levelHost < .22 ? capture.micLevel : 0,&level);
    napi_create_double(env,capture.writtenSeconds,&elapsed);
    napi_create_uint32(env,source,&context);
    napi_create_uint32(env,serial,&generation);
    napi_value browser;
    napi_get_boolean(env,capture.sourceChrome,&browser);
    napi_set_named_property(env,result,"browser",browser);
    napi_set_named_property(env,result,"context",context);
    napi_set_named_property(env,result,"level",level);
    napi_set_named_property(env,result,"elapsed",elapsed);
    napi_set_named_property(env,result,"serial",generation);
    return result;
}

static napi_value SetTargets(napi_env env, napi_callback_info info) {
    size_t count = 1;
    napi_value arg;
    napi_get_cb_info(env, info, &count, &arg, nullptr, nullptr);
    if (count != 1) return nullptr;
    NSData *json = DataArgument(env, arg);
    if (!json) return nullptr;
    AnnotationCapture *capture = activeCapture;
    NSArray *targets = [NSJSONSerialization JSONObjectWithData:json options:0 error:nil];
    if (capture && [targets isKindOfClass:NSArray.class])
        dispatch_async(capture.queue, ^{ [capture replaceTargets:targets]; });
    return nullptr;
}

static napi_value SetMarks(napi_env env, napi_callback_info info) {
    size_t count = 1;
    napi_value arg;
    napi_get_cb_info(env, info, &count, &arg, nullptr, nullptr);
    if (count != 1) return nullptr;
    NSData *data = DataArgument(env, arg);
    AnnotationCapture *capture = activeCapture;
    if (!capture) return nullptr;
    CIImage *marks=data.length ? [CIImage imageWithData:data] : nil;
    dispatch_async(capture.queue, ^{
        capture.marks=marks;
        if (!capture.paused && capture.writer && capture.lastFrame) {
            CMTime age=CMTimeSubtract(CMClockGetTime(CMClockGetHostTimeClock()),capture.frameHostTime);
            if (CMTimeGetSeconds(age)>.035) [capture writeFrame:capture.lastFrame at:CMTimeAdd(capture.frameTime,age)];
        }
    });
    return nullptr;
}

static napi_value StartRecord(napi_env env, napi_callback_info info) {
    size_t count = 8;
    napi_value args[8];
    napi_get_cb_info(env, info, &count, args, nullptr, nullptr);
    if (count != 8) return nullptr;
    CaptureCompletion completion = Completion(env, args[7]);
    if (!completion) return nullptr;
    AnnotationCapture *capture = activeCapture;
    const double x = Number(env,args[2]), y = Number(env,args[3]);
    const double w = Number(env,args[4]), h = Number(env,args[5]);
    if (!capture || !std::isfinite(x + y + w + h) || x < 0 || y < 0 || w < 0.04 || h < 0.04 ||
        x + w > 1.001 || y + h > 1.001) {
        completion(CaptureError(@"录制区域无效。"));
        return nullptr;
    }
    NSData *name = DataArgument(env, args[0]);
    NSString *file = name ? [[NSString alloc] initWithData:name encoding:NSUTF8StringEncoding] : nil;
    if (!file.length) { completion(CaptureError(@"录屏保存路径无效。")); return nullptr; }
    bool audio = false;
    napi_get_value_bool(env, args[1], &audio);
    bool mic = false;
    napi_get_value_bool(env,args[6],&mic);
    CGRect region = CGRectMake(floor(x * capture.width / 2) * 2, floor((1 - y - h) * capture.height / 2) * 2,
                               floor(w * capture.width / 2) * 2, floor(h * capture.height / 2) * 2);
    [capture record:[NSURL fileURLWithPath:file] audio:audio mic:mic region:region completion:completion];
    return nullptr;
}

static napi_value PauseRecord(napi_env env, napi_callback_info info) {
    size_t count = 2;
    napi_value args[2];
    napi_get_cb_info(env,info,&count,args,nullptr,nullptr);
    if (count != 2) return nullptr;
    CaptureCompletion completion = Completion(env,args[1]);
    if (!completion) return nullptr;
    bool paused = false;
    napi_get_value_bool(env,args[0],&paused);
    if (!activeCapture) completion(CaptureError(@"当前没有录屏。"));
    else [activeCapture pause:paused completion:completion];
    return nullptr;
}

static napi_value StopRecord(napi_env env, napi_callback_info info) {
    size_t count = 1;
    napi_value argument;
    napi_get_cb_info(env, info, &count, &argument, nullptr, nullptr);
    if (count != 1) return nullptr;
    CaptureCompletion completion = Completion(env, argument);
    if (!completion) return nullptr;
    if (!activeCapture) completion(CaptureError(@"当前没有屏幕采集。"));
    else [activeCapture finish:completion];
    return nullptr;
}

static napi_value AudioWarnings(napi_env env, napi_callback_info info) {
    napi_value result;
    napi_create_uint32(env,activeCapture.audioWarnings,&result);
    return result;
}

// Route to the visible window underneath the annotation window. Keeping the
// annotation window interactive avoids leaking the user's next drag to the page.
static bool CanPostInput() {
    return CGPreflightPostEventAccess() || AXIsProcessTrusted();
}

static pid_t InputTarget(napi_env env, napi_value handle, CGPoint point) {
    void *bytes = nullptr;
    size_t length = 0;
    if (napi_get_buffer_info(env,handle,&bytes,&length) != napi_ok || length != sizeof(void *)) return 0;
    void *pointer;
    memcpy(&pointer,bytes,sizeof(pointer));
    NSView *view = (__bridge NSView *)pointer;
    if (!view.window || view.window.windowNumber <= 0) return 0;
    const CGWindowID overlay = (CGWindowID)view.window.windowNumber;
    NSArray<NSDictionary *> *windows = CFBridgingRelease(
        CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenBelowWindow | kCGWindowListExcludeDesktopElements,overlay));
    for (NSDictionary *window in windows) {
        NSNumber *owner = window[(__bridge NSString *)kCGWindowOwnerPID];
        NSNumber *alpha = window[(__bridge NSString *)kCGWindowAlpha];
        NSDictionary *geometry = window[(__bridge NSString *)kCGWindowBounds];
        CGRect bounds;
        if (!geometry || !owner || owner.intValue == NSProcessInfo.processInfo.processIdentifier || alpha.doubleValue <= 0 ||
            !CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)geometry,&bounds) ||
            !CGRectContainsPoint(bounds,point)) continue;
        return owner.intValue;
    }
    return 0;
}

static napi_value ForwardScroll(napi_env env, napi_callback_info info) {
    size_t count = 5;
    napi_value args[5], result;
    napi_get_cb_info(env,info,&count,args,nullptr,nullptr);
    bool sent = false;
    if (count == 5 && CanPostInput()) {
        const CGPoint point = CGPointMake(Number(env,args[1]),Number(env,args[2]));
        const pid_t target = InputTarget(env,args[0],point);
        const int32_t y = (int32_t)llround(Number(env,args[3]));
        const int32_t x = (int32_t)llround(Number(env,args[4]));
        if (target && (x || y)) {
            CGEventRef wheel = CGEventCreateScrollWheelEvent(nullptr,kCGScrollEventUnitPixel,2,y,x);
            if (wheel) {
                CGEventSetLocation(wheel,point);
                CGEventPostToPid(target,wheel);
                CFRelease(wheel);
                sent = true;
            }
        }
    }
    napi_get_boolean(env,sent,&result);
    return result;
}

static napi_value HasScrollAccess(napi_env env, napi_callback_info info) {
    napi_value result;
    napi_get_boolean(env, CanPostInput(), &result);
    return result;
}

static napi_value RequestScrollAccess(napi_env env, napi_callback_info info) {
    napi_value result;
    napi_get_boolean(env, CanPostInput() || CGRequestPostEventAccess(), &result);
    return result;
}

static napi_value ForwardClick(napi_env env, napi_callback_info info) {
    size_t count = 3;
    napi_value args[3], result;
    napi_get_cb_info(env,info,&count,args,nullptr,nullptr);
    bool sent = false;
    if (count == 3 && CanPostInput()) {
        const CGPoint point = CGPointMake(Number(env,args[1]),Number(env,args[2]));
        const pid_t target = InputTarget(env,args[0],point);
        if (target) {
            CGEventRef down = CGEventCreateMouseEvent(nullptr,kCGEventLeftMouseDown,point,kCGMouseButtonLeft);
            CGEventRef up = CGEventCreateMouseEvent(nullptr,kCGEventLeftMouseUp,point,kCGMouseButtonLeft);
            if (down && up) {
                CGEventSetIntegerValueField(down,kCGMouseEventClickState,1);
                CGEventSetIntegerValueField(up,kCGMouseEventClickState,1);
                CGEventPostToPid(target,down);
                CGEventPostToPid(target,up);
                sent = true;
            }
            if (down) CFRelease(down);
            if (up) CFRelease(up);
        }
    }
    napi_get_boolean(env,sent,&result);
    return result;
}

static napi_value IsSpaceDown(napi_env env, napi_callback_info info) {
    napi_value result;
    napi_get_boolean(env,CGEventSourceKeyState(kCGEventSourceStateCombinedSessionState,49),&result);
    return result;
}

#include "long-input.inc"

void RegisterLiveCapture(napi_env env, napi_value exports) {
    const napi_property_descriptor definitions[] = {
        {"startCapture", nullptr, StartCapture}, {"stopCapture", nullptr, StopCapture},
        {"getFrame", nullptr, GetFrame}, {"setTargets", nullptr, SetTargets}, {"setMarks", nullptr, SetMarks},
        {"startRecord", nullptr, StartRecord}, {"stopRecord", nullptr, StopRecord}, {"pauseRecord", nullptr, PauseRecord},
        {"audioWarnings", nullptr, AudioWarnings},
        {"longInput", nullptr, LongInput}, {"forwardScroll", nullptr, ForwardScroll}, {"hasScrollAccess", nullptr, HasScrollAccess},
        {"requestScrollAccess", nullptr, RequestScrollAccess}, {"forwardClick", nullptr, ForwardClick}, {"isSpaceDown", nullptr, IsSpaceDown}
    };
    napi_define_properties(env, exports, sizeof(definitions) / sizeof(definitions[0]), definitions);
}
#endif
