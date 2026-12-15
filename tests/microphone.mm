// Exercise the production lifecycle with fake devices and an in-memory writer.
// No screen stream, audio hardware, permissions or output files are used.
#define ANNOTATION_MEDIA_TEST
#import "live-capture.mm"
#include <cstdio>
#include <cstdlib>

static void check(bool ok, const char *message) {
    if (!ok) { fprintf(stderr, "FAIL %s\n", message); exit(1); }
}

@interface FakeCapture : AnnotationCapture
@property(nonatomic) BOOL active, cancelOnOpen, failOpen;
@property(nonatomic) int opens, closes;
@end
@implementation FakeCapture
- (NSError *)openNarration {
    dispatch_assert_queue(self.micQueue);
    check(!self.active, "microphone opened twice");
    if (self.failOpen) return CaptureError(@"test unavailable input");
    self.active = YES;
    self.opens++;
    if (self.cancelOnOpen) self.cancelled = YES;
    return nil;
}
- (void)closeNarration {
    dispatch_assert_queue(self.micQueue);
    if (self.active) self.closes++;
    self.active = NO;
}
@end

@interface FakeWriter : NSObject
@property(nonatomic) AVAssetWriterStatus status;
@property(nonatomic,copy) dispatch_block_t pending;
@end
@implementation FakeWriter
- (NSError *)error { return nil; }
- (void)cancelWriting { self.status = AVAssetWriterStatusCancelled; }
- (void)markAsFinished {}
- (void)finishWritingWithCompletionHandler:(dispatch_block_t)block {
    self.pending = block; // Simulate slow file I/O after the user stopped.
}
@end

static void request(void (^action)(CaptureCompletion), bool expectError = false) {
    auto done = dispatch_semaphore_create(0);
    action(^(NSError *error) {
        check((error != nil) == expectError, "unexpected completion status");
        dispatch_semaphore_signal(done);
    });
    check(!dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 5*NSEC_PER_SEC)),
          "completion did not arrive");
}

static FakeCapture *session(BOOL mic) {
    FakeCapture *c = [FakeCapture new];
    FakeWriter *writer = [FakeWriter new];
    writer.status = AVAssetWriterStatusWriting;
    c.writer = (id)writer;
    c.video = (id)writer;
    c.running = YES;
    c.pauseOffset = kCMTimeZero;
    c.narrationRequested = mic;
    if (mic) {
        c.microphone = (id)writer;
        request(^(CaptureCompletion done) { [c startNarration:done]; });
    }
    return c;
}

// Observe the queues without issuing a stop that would mask a missed teardown.
static void expect(FakeCapture *c, int opens, int closes, const char *where) {
    dispatch_sync(c.queue, ^{});
    dispatch_sync(c.micQueue, ^{
        check(c.opens == opens && c.closes == closes && c.active == (opens > closes), where);
    });
}

int main() {
    @autoreleasepool {
        alarm(25);
        for (int mic : {0, 1}) {
            FakeCapture *c = session(mic);
            expect(c, mic, 0, "initial state");
            request(^(CaptureCompletion done) { [c pause:YES completion:done]; });
            expect(c, mic, mic, "pause must release the microphone");
            if (mic) {
                c.failOpen = YES;
                request(^(CaptureCompletion done) { [c pause:NO completion:done]; }, true);
                expect(c, 1, 1, "failed resume must leave microphone off");
                check(c.paused, "failed resume must keep the video paused");
                c.failOpen = NO;
            }
            request(^(CaptureCompletion done) { [c pause:NO completion:done]; });
            expect(c, 2*mic, mic, "resume must respect the original microphone option");
            check(!c.paused && CMTimeCompare(c.pauseOffset, kCMTimeZero) > 0, "resume clock");
            dispatch_sync(c.queue, ^{ [c cancelRecording]; [c cancelRecording]; });
            expect(c, 2*mic, 2*mic, "repeated cancellation");
        }
        FakeCapture *cancelled = [FakeCapture new];
        cancelled.running = cancelled.narrationRequested = cancelled.cancelOnOpen = YES;
        request(^(CaptureCompletion done) { [cancelled startNarration:done]; }, true);
        expect(cancelled, 1, 1, "cancelled while microphone was starting");

        FakeCapture *interrupted = session(YES);
        [interrupted stream:(id)[NSObject new] didStopWithError:CaptureError(@"test interruption")];
        expect(interrupted, 1, 1, "stream interruption");
        [interrupted stopNarration:nil];
        request(^(CaptureCompletion done) {
            [interrupted stopNarration:^{ dispatch_assert_queue(interrupted.queue); done(nil); }];
        });
        expect(interrupted, 1, 1, "duplicate stops");

        for (int video : {0, 1}) {
            FakeCapture *c = session(YES);
            FakeWriter *writer = (id)c.writer;
            if (video) c.lastWritten = kCMTimeZero;
            request(^(CaptureCompletion done) {
                [c finish:done];
                if (!video) return;
                expect(c, 1, 1, "microphone active while waiting for file finalization");
                check(writer.pending != nil, "writer not finalizing");
                writer.status = AVAssetWriterStatusCompleted;
                writer.pending();
                writer.pending = nil;
            }, !video);
            expect(c, 1, 1, video ? "normal finish" : "finish before first frame");
        }
        puts("PASS microphone pause, resume and retry, disabled input, cancellation, interruption, repeated stop, slow writer and missing video");
    }
    return 0;
}
