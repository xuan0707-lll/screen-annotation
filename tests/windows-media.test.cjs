"use strict";

// Exercise the production renderer against in-memory sources. No active
// desktop, microphone, encoder, Electron process, IPC or user file is needed.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const vmScript = new vm.Script(fs.readFileSync(path.join(__dirname, "../windows-media.js"), "utf8"));
const full = [0, 0, 1, 1];
const turn = () => new Promise(resolve => setImmediate(resolve));

function harness(t, options = {}) {
  const state = { now: 100, displays: [], microphones: [], tracks: [], requests: [], writes: [], contexts: [], draws: [], pcm: [] };
  function track(kind) {
    const x = { kind, readyState: "live", enabled: true, stop() { this.readyState = "ended"; } };
    state.tracks.push(x);
    return x;
  }
  function stream(...tracks) {
    return {
      getTracks: () => tracks,
      getVideoTracks: () => tracks.filter(x => x.kind === "video"),
      getAudioTracks: () => tracks.filter(x => x.kind === "audio"),
      addTrack: x => tracks.push(x)
    };
  }
  const devices = {
    getDisplayMedia: async request => {
      state.requests.push(request);
      const screen = stream(track("video"));
      if (request.audio && !options.noSystemAudio) screen.addTrack(track("audio"));
      state.displays.push(screen);
      await options.displayGate;
      return screen;
    },
    getUserMedia: async request => {
      assert.equal(request.video, false);
      if (options.rejectMic) throw new Error("denied");
      const mic = stream(track("audio"));
      state.microphones.push(mic);
      await options.micGate;
      return mic;
    }
  };
  const document = {
    createElement: tag => {
      if (tag === "video") {
        return { videoWidth: 3840, videoHeight: 2160, readyState: 3, currentTime: 1,
          play: async function () { assert.ok(this.muted); state.video = this; } };
      }
      assert.equal(tag, "canvas");
      return {
        getContext: () => ({ drawImage(...args) { state.draws.push(args); } }),
        captureStream(fps) { assert.equal(fps, 30); return stream(track("video")); },
        toBlob(fn, type) { assert.equal(type, "image/jpeg"); fn(new Blob([Uint8Array.of(0xff, 0xd8)])); }
      };
    }
  };
  class AudioNode {
    connect(target) { this.target = target; }
    disconnect() { this.target = null; }
  }
  class AudioContext {
    constructor({ sampleRate }) {
      state.contexts.push(this);
      this.inputs = [];
      this.sampleRate = sampleRate;
      this.destination = new AudioNode();
      this.audioWorklet = { async addModule(url) {
        assert.equal(url, "windows-media.js");
        if (options.noModule) throw new Error("Cannot load file module");
      } };
    }
    createScriptProcessor(size, channels, outputs) {
      if (options.noScript) throw new Error("ScriptProcessor disabled");
      assert.deepEqual([size, channels, outputs], [512, 1, 1]);
      const node = new AudioNode();
      node.emit = samples => node.onaudioprocess?.({ inputBuffer: { getChannelData: i => i === 0 && samples } });
      return node;
    }
    async resume() {}
    async close() { this.closed = true; }
    createMediaStreamDestination() { return this.mix = { stream: stream(track("audio")) }; }
    createMediaStreamSource(source) {
      const input = Object.assign(new AudioNode(), { source });
      this.inputs.push(input);
      return input;
    }
    createGain() { return Object.assign(new AudioNode(), { gain: { value: 1 } }); }
    createAnalyser() { return Object.assign(new AudioNode(), { getFloatTimeDomainData(a) { a[0] = -0.75; } }); }
  }
  class MediaRecorder {
    constructor(source, format) {
      this.state = "inactive";
      this.source = source;
      this.format = format;
      state.recorder = this;
    }
    start() {
      if (options.failStart) throw new Error("encoder start");
      this.state = "recording";
    }
    emit(data) { this.ondataavailable({ data: new Blob([data]) }); }
    stop() {
      this.state = "inactive";
      queueMicrotask(() => { this.emit(Uint8Array.of(0x55)); this.onstop(); });
    }
    pause() { this.state = "paused"; }
    resume() { this.state = "recording"; }
  }
  // Load the same file in a second scope, as Chromium does for AudioWorklet.
  let Worklet;
  vmScript.runInNewContext({
    AudioWorkletProcessor: class {},
    registerProcessor(name, ctor) { assert.equal(name, "mic-pcm"); Worklet = ctor; }
  });
  class AudioWorkletNode extends AudioNode {
    constructor(ctx, name, cfg) {
      super();
      assert.equal(ctx.sampleRate, 16000);
      assert.equal(name, "mic-pcm");
      assert.equal(cfg.channelCount, 1);
      assert.equal(cfg.channelCountMode, "explicit");
      this.port = { close() { this.closed = true; } };
      const processor = new Worklet();
      processor.port = { postMessage: data => this.port.onmessage?.({ data }) };
      this.emit = samples => processor.process([[samples]]);
    }
  }
  const window = {};
  vmScript.runInNewContext({ window, document, navigator: { mediaDevices: devices }, AudioContext, AudioWorkletNode, MediaRecorder,
    createImageBitmap: async source => ({ width: source.videoWidth, height: source.videoHeight, close() {} }),
    setTimeout, clearTimeout, setInterval, clearInterval, Blob, performance: { now: () => state.now } });
  const media = window.createWindowsMedia({
    async windowsPcm(bytes) {
      assert.equal(bytes.byteLength % 2, 0);
      assert.ok(bytes.byteLength <= 128 * 1024);
      if (options.writePcm) await options.writePcm(bytes);
      state.pcm.push(Buffer.from(bytes));
    },
    async writeChunk(bytes) {
      if (options.failure) throw new Error("disk full");
      if (options.write) await options.write(bytes);
      state.writes.push(Buffer.from(bytes));
    }
  });
  t.after(() => media.dispose());
  state.assertReleased = () => {
    assert.ok(state.tracks.every(x => x.readyState === "ended"), "all device and encoder tracks must have stopped");
    assert.ok(state.contexts.every(x => x.closed), "all audio contexts must have closed");
  };
  return Object.assign(state, { media });
}

test("long screenshots never request audio and duplicate frames keep just a heartbeat", async t => {
  const h = harness(t);
  await h.media.begin();
  const first = await h.media.frame(undefined, undefined, true);
  assert.equal(first.bitmap.width, 3840);
  const idle = await h.media.frame(first.serial, first.context, true);
  assert.equal(idle.serial, first.serial);
  assert.equal(idle.bitmap, undefined);
  h.video.currentTime++;
  const jpeg = await h.media.frame(idle.serial, idle.context);
  assert.deepEqual([...jpeg.jpeg], [0xff, 0xd8]);
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].audio, false);
  assert.equal(h.microphones.length, 0);
  assert.equal(h.contexts.length, 0);
  h.media.dispose();
  h.assertReleased();
});

test("video-only recording crops both source and ink, clears old ink, and drains the final block", async t => {
  const h = harness(t);
  await h.media.begin();
  await assert.rejects(h.media.start({}, [0.99, 0, 0.5, 1]), /选区/);
  await h.media.start({}, [0.25, 0.25, 0.5, 0.5]);
  assert.equal(h.recorder.source.getAudioTracks().length, 0);
  assert.equal(h.recorder.format.mimeType, "video/webm;codecs=vp8");
  assert.deepEqual(h.draws[0].slice(1), [960, 540, 1920, 1080, 0, 0, 1920, 1080]);
  const ink = { width: 1920, height: 1080, getContext() {} };
  h.media.marks(ink);
  await h.media.pause(true);
  assert.equal(h.draws.at(-1)[0], ink);
  assert.deepEqual(h.draws.at(-1).slice(1), [480, 270, 960, 540, 0, 0, 1920, 1080]);
  await h.media.pause(false);
  h.media.marks("");
  const end = h.media.stop();
  assert.equal(h.media.stop(), end);
  await end;
  assert.equal(h.draws.at(-1)[0], h.video);
  assert.equal(h.writes[0][0], 0x55);
  h.assertReleased();
});

test("one mixed audio track, microphone release / reacquisition and pause-aware time", async t => {
  const h = harness(t);
  await h.media.begin();
  await h.media.start({ microphone: true, system: true }, full);
  assert.equal(h.displays.length, 2);
  assert.equal(h.displays[0].getVideoTracks()[0].readyState, "ended");
  assert.equal(h.recorder.format.mimeType, "video/webm;codecs=vp8,opus");
  assert.equal(h.recorder.source.getAudioTracks().length, 1);
  const [ctx] = h.contexts;
  assert.equal(ctx.inputs.length, 2);
  assert.ok(ctx.inputs.every(i => i.target.target === ctx.mix));
  assert.equal(ctx.inputs[0].source, h.displays[1]);
  assert.equal(ctx.inputs[1].source, h.microphones[0]);
  h.now += 2600;
  assert.equal((await h.media.frame()).level, 0.75);
  await h.media.pause(true);
  assert.equal(h.microphones[0].getAudioTracks()[0].readyState, "ended");
  assert.equal(h.displays[1].getAudioTracks()[0].enabled, false);
  h.now += 15000;
  const paused = await h.media.frame();
  assert.equal(paused.elapsed, 2.6);
  assert.equal(paused.level, 0);
  await h.media.pause(false);
  assert.equal(h.displays[1].getAudioTracks()[0].enabled, true);
  assert.equal(h.microphones.length, 2);
  h.now += 500;
  assert.equal((await h.media.frame()).elapsed, 3.1);
  const end = h.media.stop();
  assert.equal(h.microphones[1].getAudioTracks()[0].readyState, "ended");
  await end;
  h.assertReleased();
});

test("late device approval after cancellation cannot leak microphone or display tracks", async t => {
  let releaseDisplay, releaseMic;
  const opts = { displayGate: new Promise(resolve => { releaseDisplay = resolve; }),
    micGate: new Promise(resolve => { releaseMic = resolve; }) };
  const h = harness(t, opts);
  const opening = h.media.begin();
  h.media.dispose();
  await assert.rejects(opening, /取消/);
  releaseDisplay();
  await turn();
  h.assertReleased();
  await h.media.begin();
  const starting = h.media.start({ microphone: true }, full);
  await turn();
  assert.equal(h.microphones.length, 1);
  h.media.dispose();
  await assert.rejects(starting, /取消/);
  releaseMic();
  await turn();
  h.assertReleased();
});

test("denied mic and missing loopback allow an explicit silent retry", async t => {
  const h = harness(t, { rejectMic: true, noSystemAudio: true });
  await h.media.begin();
  await assert.rejects(h.media.start({ microphone: true }, full), /麦克风/);
  await assert.rejects(h.media.start({ system: true }, full), /系统音轨/);
  assert.equal(h.displays[0].getVideoTracks()[0].readyState, "live");
  assert.equal(h.displays[1].getVideoTracks()[0].readyState, "ended");
  await h.media.start({}, full);
  await h.media.stop();
  h.assertReleased();
});

test("encoder start failure releases newly acquired devices", async t => {
  const h = harness(t, { failStart: true });
  await h.media.begin();
  await assert.rejects(h.media.start({ microphone: true, system: true }, full), /encoder start/);
  assert.equal(h.microphones[0].getAudioTracks()[0].readyState, "ended");
  h.media.dispose();
  h.assertReleased();
});

test("large chunks are split in order and stop waits for the slow writer", async t => {
  let pending = false;
  const h = harness(t, { async write() {
    assert.equal(pending, false);
    pending = true;
    await turn();
    pending = false;
  } });
  await h.media.begin();
  await h.media.start({}, full);
  const payload = Buffer.alloc(1_200_000, 13);
  h.recorder.emit(payload);
  h.recorder.emit(Uint8Array.of(52, 11));
  await h.media.stop();
  assert.ok(h.writes.every(chunk => chunk.length <= 512 * 1024));
  assert.deepEqual(Buffer.concat(h.writes), Buffer.concat([payload, Buffer.from([52, 11, 0x55])]));
  h.assertReleased();
});

test("asynchronous disk errors release inputs and surface at stop", async t => {
  const h = harness(t, { failure: true });
  await h.media.begin();
  await h.media.start({ microphone: true }, full);
  h.recorder.emit(Uint8Array.of(1));
  await turn();
  await assert.rejects(h.media.frame(), /disk full/);
  await assert.rejects(h.media.stop(), /disk full/);
  h.assertReleased();
});

test("stop while the microphone reopens cannot turn the input on after the user left", async t => {
  const opts = {};
  const h = harness(t, opts);
  await h.media.begin();
  await h.media.start({ microphone: true }, full);
  await h.media.pause(true);
  let grant;
  opts.micGate = new Promise(resolve => { grant = resolve; });
  const resume = h.media.pause(false);
  const end = h.media.stop();
  await assert.rejects(resume, /取消/);
  await end;
  grant();
  await turn();
  h.assertReleased();
});

test("disconnect ends the preview but still allows an orderly flush and a fresh session", async t => {
  const h = harness(t);
  await h.media.begin();
  const { context } = await h.media.frame();
  await h.media.start({ microphone: true }, full);
  h.recorder.emit(Uint8Array.of(33));
  h.displays[0].getVideoTracks()[0].stop();
  await assert.rejects(h.media.frame(), /断开/);
  await h.media.stop();
  assert.deepEqual([...Buffer.concat(h.writes)], [33, 0x55]);
  h.assertReleased();
  h.media.dispose();
  await h.media.begin();
  assert.notEqual((await h.media.frame()).context, context);
  h.media.dispose();
  h.assertReleased();
});

test("only a transcribing microphone gets a separate PCM branch", async t => {
  for (const audio of [{ microphone: true, transcribe: false }, { system: true, transcribe: true }]) {
    const h = harness(t);
    await h.media.begin();
    await h.media.start(audio, full);
    assert.deepEqual(h.contexts.map(c => c.sampleRate), [48000]);
    await h.media.stop();
    assert.equal(h.pcm.length, 0);
    h.assertReleased();
  }
});

for (const noModule of [false, true]) {
  test("16 kHz mono PCM excludes loopback and paused samples (" + (noModule ? "fallback" : "worklet") + ")", async t => {
    const h = harness(t, { noModule });
    await h.media.begin();
    await h.media.start({ microphone: true, system: true, transcribe: true }, full);
    const [mix, speech] = h.contexts;
    assert.equal(mix.sampleRate, 48000);
    assert.equal(mix.inputs.length, 2);
    assert.equal(h.recorder.source.getAudioTracks().length, 1);
    assert.equal(speech.sampleRate, 16000);
    assert.equal(speech.inputs.length, 1);
    assert.equal(speech.inputs[0].source, h.microphones[0]);
    const first = speech.inputs[0].target;
    assert.equal(!!first.port, !noModule);
    assert.equal(first.target, speech.destination);
    first.emit(Float32Array.of(-1.5, -1, -0.5, 0, 0.5, 1, 1.5));
    h.now += 0.5; // 8 samples elapsed, including one pending render sample.
    await h.media.pause(true);
    await turn();
    assert.equal(first.target, null);
    if (first.port) assert.equal(first.port.closed, true);
    assert.equal(h.pcm.length, 1);
    h.now += 5000;
    first.emit(new Float32Array(80000).fill(0.1));
    await h.media.pause(false);
    assert.equal(speech.inputs[1].source, h.microphones[1]);
    first.emit(Float32Array.of(1));
    speech.inputs[1].target.emit(Float32Array.of(0.25, -0.25));
    h.now += 0.125;
    await h.media.stop();
    const pcm = Buffer.concat(h.pcm);
    assert.equal(pcm.length, 20);
    assert.deepEqual(Array.from({length: 10}, (_, i) => pcm.readInt16LE(i * 2)),
      [-32768, -32768, -16384, 0, 16384, 32767, 32767, 0, 8192, -8192]);
    h.assertReleased();
  });
}

test("PCM chunks are serialized and fully drained before stop resolves", async t => {
  let release, inFlight = false;
  const gate = new Promise(resolve => { release = resolve; });
  const h = harness(t, { async writePcm() {
    assert.equal(inFlight, false);
    inFlight = true;
    await gate;
    inFlight = false;
  } });
  await h.media.begin();
  await h.media.start({ microphone: true, transcribe: true }, full);
  const node = h.contexts[1].inputs[0].target;
  for (let i = 0; i < 625; i++) node.emit(new Float32Array(128).fill(i / 625));
  h.now += 5000;
  let ended = false;
  const end = h.media.stop().then(() => { ended = true; });
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(inFlight, true);
  assert.equal(ended, false);
  release();
  await end;
  const bytes = Buffer.concat(h.pcm);
  assert.ok(h.pcm.length > 1);
  assert.equal(bytes.length, 160000);
  for (let i = 0; i < 625; i++) {
    assert.equal(bytes.readInt16LE(i * 256), Math.round(Math.fround(i / 625) * 32768));
  }
  h.assertReleased();
});

test("failed speech setup, write, or render signals incomplete PCM without losing WebM", async t => {
  for (const opts of [{ noModule: true, noScript: true },
    { writePcm(b) { if (b.length) throw Error("audio write failed"); } }, { renderError: true }]) {
    const h = harness(t, opts);
    await h.media.begin();
    await h.media.start({ microphone: true, transcribe: true }, full);
    const node = h.contexts[1].inputs[0].target;
    if (opts.renderError) node.onprocessorerror();
    else node?.emit(new Float32Array(4096));
    h.now += 256;
    await h.media.stop();
    assert.deepEqual(h.pcm.map(b => b.length), [0]);
    assert.deepEqual(h.writes.map(b => b[0]), [0x55]);
    h.assertReleased();
  }
});
