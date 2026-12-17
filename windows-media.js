"use strict";

// Runs in the trusted Windows editor. The main process supplies its display
// through Electron's display-media handler and excludes this window from capture.
// Encoded WebM chunks and (only when requested) separate microphone PCM cross IPC.
// The recording and still frames use one stream.
function createWindowsMedia(bridge) {
  let live, generation = 0;
  const cancelled = () => new Error("采集已取消。");
  const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());
  const disconnect = node => { try { node?.disconnect(); } catch {} };
  const deadline = (promise, ms, message) => {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  };

  // Neither getDisplayMedia nor getUserMedia is abortable. A permission prompt
  // can outlive the editor. In that case immediately stop all newly granted tracks.
  function acquire(owner, request, message) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        owner.pending.delete(cancel);
        fn(value);
      };
      const cancel = () => finish(reject, cancelled());
      const timer = setTimeout(() => finish(reject, new Error(message)), 12000);
      owner.pending.add(cancel);
      request.then(stream => {
        if (settled) stopTracks(stream);
        else finish(resolve, stream);
      }, () => finish(reject, new Error(message)));
    });
  }

  function closeScreen(screen) {
    if (!screen) return;
    stopTracks(screen.stream);
    screen.video.srcObject = null;
  }

  async function openScreen(owner, system) {
    const stream = await acquire(owner, navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { max: 30 } },
      audio: system ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
      systemAudio: system ? "include" : "exclude"
    }), system ? "无法录制系统声音，请关闭系统声音后重试。" : "无法读取屏幕，请检查 Windows 屏幕捕获设置。");
    if (owner.closed) { stopTracks(stream); throw cancelled(); }
    const video = document.createElement("video");
    owner.screen = { stream, video };
    try {
      if (!system) stream.getAudioTracks().forEach(track => track.stop());
      else if (!stream.getAudioTracks().length) throw new Error("未取得系统音轨，请关闭系统声音后重试。");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await deadline(video.play(), 6000, "屏幕画面加载超时。");
      if (owner.closed) throw cancelled();
      if (!video.videoWidth || !video.videoHeight) throw new Error("未取得有效的屏幕画面。");
    } catch (error) {
      closeScreen(owner.screen);
      owner.screen = null;
      throw error;
    }
  }

  async function begin() {
    if (live) throw new Error("屏幕采集已开始。");
    const s = live = { context: ++generation, serial: 0, pending: new Set() };
    try { await openScreen(s, false); }
    catch (error) {
      if (s === live) dispose();
      throw error;
    }
  }

  // Reuse the granted mic stream. Chromium resamples this second branch to
  // Whisper's input rate without changing the 48 kHz mix recorded in WebM.
  const speechRate = 16000;
  async function prepareSpeech(r) {
    const p = r.speech = { writes: Promise.resolve(), queued: 0, count: 0,
      buffer: new Int16Array(4096), used: 0 };
    try {
      const ctx = p.ctx = new AudioContext({ sampleRate: speechRate });
      if (ctx.sampleRate !== speechRate) throw Error("Unsupported microphone sample rate");
      await deadline(ctx.resume(), 3000, "转写音频设备没有响应。");
      if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined" && !r.closed) {
        // File-origin module loading depends on the Chromium runtime. The
        // fallback uses the very same stream and needs no CSP changes.
        try {
          await deadline(ctx.audioWorklet.addModule("windows-media.js"), 3000, "录音处理器加载超时。");
          p.worklet = true;
        } catch {}
      }
    } catch { p.failed = true; }
  }

  function flushSpeech(r, p) {
    if (!p.used || p.failed || r.abandoned) return;
    const bytes = new Uint8Array(p.buffer.buffer.slice(0, p.used * 2));
    p.used = 0;
    // Bound a slow disk independently of video. A failed transcript must
    // never stop the recorder or silently look like a complete one.
    if (p.queued + bytes.length > 1024 * 1024) { p.failed = true; return; }
    p.queued += bytes.length;
    p.writes = p.writes.then(async () => {
      if (r.abandoned || p.failed) return;
      if (await deadline(bridge.windowsPcm(bytes), 8000, "写入讲解超时。") === false) p.failed = true;
    }).catch(() => { p.failed = true; }).finally(() => { p.queued -= bytes.length; });
  }

  function attachSpeech(r) {
    const p = r.speech;
    if (!p || p.failed) return;
    try {
      const source = p.source = p.ctx.createMediaStreamSource(r.mic);
      function collect(samples) {
        if (p.failed || p.source !== source || r.stopping || r.closed || r.pausedAt != null) return;
        for (let i = 0; i < samples.length; i++) {
          p.buffer[p.used++] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768)));
          p.count++;
          if (p.used === p.buffer.length) flushSpeech(r, p);
        }
      }
      if (p.worklet) {
        p.node = new AudioWorkletNode(p.ctx, "mic-pcm", { channelCount: 1, channelCountMode: "explicit" });
        p.node.port.onmessage = event => collect(event.data);
        p.node.onprocessorerror = () => { p.failed = true; };
      } else {
        p.node = p.ctx.createScriptProcessor(512, 1, 1);
        p.node.onaudioprocess = event => collect(event.inputBuffer.getChannelData(0));
      }
      source.connect(p.node);
      // Both processors leave their sole output silent. Connecting it keeps
      // the audio graph rendering without monitoring the mic on speakers.
      p.node.connect(p.ctx.destination);
    } catch { p.failed = true; }
  }

  function detachSpeech(r) {
    const p = r.speech;
    if (!p?.source) return;
    disconnect(p.source);
    disconnect(p.node);
    if (p.node?.port) {
      p.node.onprocessorerror = p.node.port.onmessage = null;
      p.node.port.close();
    } else if (p.node) p.node.onaudioprocess = null;
    p.node = p.source = null;
    if (p.failed || r.abandoned) return;
    // Account for a partial render buffer at each pause so the transcript
    // timeline stays aligned with the marks after repeated mic restarts.
    const missing = Math.round(elapsed(r) * speechRate) - p.count;
    if (Math.abs(missing) > 2 * speechRate) { p.failed = true; return; }
    for (let i = 0; i < missing; i++) {
      p.buffer[p.used++] = 0;
      p.count++;
      if (p.used === p.buffer.length) flushSpeech(r, p);
    }
    flushSpeech(r, p);
  }

  async function finishSpeech(r) {
    const p = r.speech;
    if (!p) return;
    await p.writes;
    if (!r.abandoned && (p.failed || !p.count)) {
      try { await deadline(bridge.windowsPcm(new Uint8Array()), 3000, "转写不可用。"); } catch {}
    }
  }

  function releaseMic(r) {
    detachSpeech(r);
    stopTracks(r.mic);
    disconnect(r.micInput);
    disconnect(r.meter);
    r.mic = r.micInput = r.meter = null;
  }

  async function connectMic(r) {
    const mic = await acquire(r, navigator.mediaDevices.getUserMedia({
      video: false, audio: { echoCancellation: true, noiseSuppression: true }
    }), "无法使用麦克风，请检查 Windows 的麦克风权限和输入设备，或关闭麦克风后重试。");
    if (r.closed || r.stopping) { stopTracks(mic); throw cancelled(); }
    r.mic = mic;
    try {
      r.micInput = r.audio.createMediaStreamSource(mic);
      r.meter = r.audio.createAnalyser();
      r.meter.fftSize = 1024;
      r.samples = new Float32Array(r.meter.fftSize);
      r.micInput.connect(r.meter);
      r.meter.connect(r.mix);
    } catch (error) { releaseMic(r); throw error; }
  }

  function micLevel(r) {
    if (!r?.meter || r.pausedAt != null) return 0;
    r.meter.getFloatTimeDomainData(r.samples);
    let peak = 0;
    for (const sample of r.samples) peak = Math.max(peak, Math.abs(sample));
    return Math.min(1, peak);
  }

  function elapsed(r) {
    return r?.started == null ? 0 :
      Math.max(0, ((r.pausedAt ?? performance.now()) - r.started - r.pausedMs) / 1000);
  }

  async function frame(serial, context, bitmap = false) {
    const s = live;
    if (!s) return null;
    const r = s.record;
    if (r?.failure) throw r.failure;
    if (r?.stopping || !s.screen) return null;
    const { video, stream } = s.screen;
    if (video.error || stream.getVideoTracks()[0]?.readyState !== "live" ||
        r?.mic?.getAudioTracks()[0]?.readyState === "ended" ||
        (r?.system && r.screen?.stream.getAudioTracks()[0]?.readyState === "ended")) {
      throw new Error("采集设备已断开，正在结束本次采集。");
    }
    const result = { level: micLevel(r), elapsed: elapsed(r), serial: s.serial, context: s.context, tracking: [] };
    const stamp = video.getVideoPlaybackQuality?.().totalVideoFrames || video.currentTime;
    if (stamp === s.stamp && serial === s.serial && context === s.context) return result;
    if (video.readyState < 2) return null;
    // Preserve full monitor resolution for stitching even if encoding at 1080p.
    if (bitmap) {
      result.bitmap = await createImageBitmap(video);
    } else {
      const preview = s.preview ??= document.createElement("canvas");
      if (preview.width !== video.videoWidth) preview.width = video.videoWidth;
      if (preview.height !== video.videoHeight) preview.height = video.videoHeight;
      preview.getContext("2d", { alpha: false }).drawImage(video, 0, 0);
      const blob = await new Promise(resolve => preview.toBlob(resolve, "image/jpeg", 0.94));
      if (!blob) throw new Error("未能生成预览画面。");
      result.jpeg = new Uint8Array(await blob.arrayBuffer());
    }
    if (s !== live || s.screen?.video !== video) {
      result.bitmap?.close();
      return null;
    }
    s.stamp = stamp;
    result.serial = ++s.serial;
    return result;
  }

  function draw(r) {
    const { video } = r.screen;
    if (video.readyState < 2) return;
    const [x, y, w, h] = r.bounds;
    const paint = (image, width, height) => {
      r.context.drawImage(image, x * width, y * height, w * width, h * height,
        0, 0, r.canvas.width, r.canvas.height);
    };
    paint(video, video.videoWidth, video.videoHeight);
    if (r.ink) paint(r.ink, r.ink.width, r.ink.height);
  }

  // The editor can pass its transparent ink canvas directly; PNG is supported
  // for delayed messages. Never let an old decode restore already erased marks.
  function marks(input) {
    const r = live?.record;
    if (!r || r.stopping || r.closed || r.pausedAt != null) return;
    const ticket = ++r.inkVersion;
    if (!input || input.getContext) {
      r.ink?.close?.();
      r.ink = input || null;
      r.pendingInk = null;
      return;
    }
    const data = typeof input === "string" ? Uint8Array.from(atob(input.split(",")[1]), c => c.charCodeAt(0)) : input;
    r.pendingInk = createImageBitmap(new Blob([data], { type: "image/png" })).then(image => {
      if (r.closed || ticket !== r.inkVersion) return image.close();
      r.ink?.close?.();
      r.ink = image;
    }).catch(() => { /* The next valid overlay replaces the last good one. */ });
  }

  function closeRecord(r) {
    if (r.closed) return;
    r.closed = true;
    for (const cancel of r.pending) cancel();
    clearInterval(r.timer);
    releaseMic(r);
    disconnect(r.systemInput);
    stopTracks(r.mix?.stream);
    stopTracks(r.output);
    r.speech?.ctx?.close().catch(() => {});
    r.audio?.close().catch(() => {});
    r.ink?.close?.();
    r.ink = null;
    closeScreen(r.screen);
  }

  function releaseEncoder(r) {
    try {
      if (r.recorder && r.recorder.state !== "inactive") r.recorder.stop();
    } catch (error) {
      r.failure ??= error;
    } finally {
      closeRecord(r);
    }
  }

  function fail(r, error) {
    r.failure ??= error;
    releaseEncoder(r);
  }

  function enqueue(r, blob) {
    if (!blob?.size || r.abandoned || r.failure) return;
    r.queuedBytes += blob.size;
    if (r.queuedBytes > 32 * 1024 * 1024) {
      fail(r, new Error("录屏写入速度过慢，请检查磁盘剩余空间。"));
      return;
    }
    r.writes = r.writes.then(async () => {
      const limit = 512 * 1024;
      for (let offset = 0; offset < blob.size; offset += limit) {
        if (r.abandoned || r.failure) return;
        const chunk = new Uint8Array(await blob.slice(offset, offset + limit).arrayBuffer());
        if (r.abandoned || r.failure) return;
        const result = await deadline(bridge.writeChunk(chunk), 10000, "录屏写入超时。");
        if (result === false) throw new Error("录屏写入失败。");
        r.bytes += chunk.length;
      }
    }).catch(error => fail(r, error)).finally(() => { r.queuedBytes -= blob.size; });
  }

  async function start(audio, bounds) {
    const s = live;
    if (!s?.screen || s.record) throw new Error("请先选择录屏区域。");
    if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(n => Number.isFinite(n) && n >= 0) ||
        !bounds[2] || !bounds[3] || bounds[0] + bounds[2] > 1.000001 || bounds[1] + bounds[3] > 1.000001) {
      throw new Error("录屏选区无效。");
    }
    const r = s.record = { pending: new Set(), bounds, system: !!audio.system, microphone: !!audio.microphone,
      inkVersion: 0, writes: Promise.resolve(), bytes: 0, queuedBytes: 0, pausedMs: 0 };
    try {
      // Never open system audio for screenshots, mode selection or mic-only takes.
      if (r.system) await openScreen(r, true);
      if (r.microphone || r.system) {
        r.audio = new AudioContext({ sampleRate: 48000 });
        r.mix = r.audio.createMediaStreamDestination();
        await deadline(r.audio.resume(), 5000, "音频设备没有响应。");
        if (r.closed) throw cancelled();
        if (r.system) {
          r.systemInput = r.audio.createMediaStreamSource(r.screen.stream);
          const gain = r.audio.createGain();
          gain.gain.value = r.microphone ? 0.65 : 1;
          r.systemInput.connect(gain);
          gain.connect(r.mix);
        }
        if (r.microphone) await connectMic(r);
        if (r.microphone && audio.transcribe && !r.closed) await prepareSpeech(r);
      }
      if (r.closed) throw cancelled();
      const screen = r.screen || s.screen;
      const {video} = screen;
      const width = video.videoWidth * bounds[2], height = video.videoHeight * bounds[3];
      const scale = Math.min(1, 1920 / Math.max(width, height));
      r.canvas = document.createElement("canvas");
      r.canvas.width = Math.max(2, Math.floor(width * scale / 2) * 2);
      r.canvas.height = Math.max(2, Math.floor(height * scale / 2) * 2);
      r.context = r.canvas.getContext("2d", { alpha: false });
      r.output = r.canvas.captureStream(30);
      if (r.mix) r.output.addTrack(r.mix.stream.getAudioTracks()[0]);
      const mimeType = r.mix ? "video/webm;codecs=vp8,opus" : "video/webm;codecs=vp8";
      r.recorder = new MediaRecorder(r.output, { mimeType, videoBitsPerSecond: 8000000 });
      r.ended = new Promise(resolve => {
        r.recorder.onstop = () => {
          if (!r.stopping && !r.closed) fail(r, new Error("录屏意外中断。"));
          resolve();
        };
      });
      r.recorder.ondataavailable = event => enqueue(r, event.data);
      r.recorder.onerror = () => fail(r, new Error("录屏编码中断。"));
      r.recorder.start(500);
      r.started = performance.now();
      attachSpeech(r);
      if (r.system) {
        closeScreen(s.screen);
        s.screen = screen;
        s.stamp = undefined;
      }
      r.screen = screen;
      draw(r);
      r.timer = setInterval(() => {
        if (r.pausedAt != null || r.closed || r.stopping) return;
        try { draw(r); }
        catch (error) { fail(r, error); }
      }, 1000 / 30);
    } catch (error) {
      r.abandoned = true;
      fail(r, error);
      s.record = null;
      throw error;
    }
  }

  async function pause(paused) {
    const r = live?.record;
    if (!r?.recorder || r.stopping || r.closed) throw new Error("当前没有录屏。");
    if (paused === (r.pausedAt != null)) return;
    if (paused) {
      r.pausedAt = performance.now();
      releaseMic(r);
      r.screen.stream.getAudioTracks().forEach(track => { track.enabled = false; });
      try {
        draw(r);
        r.recorder.pause();
      } catch (error) {
        fail(r, error);
        throw error;
      }
    } else {
      if (r.microphone) await connectMic(r);
      if (r.closed || r.stopping) throw cancelled();
      try {
        r.recorder.resume();
        r.screen.stream.getAudioTracks().forEach(track => { track.enabled = true; });
        r.pausedMs += performance.now() - r.pausedAt;
        r.pausedAt = null;
        attachSpeech(r);
      } catch (error) { releaseMic(r); throw error; }
    }
  }

  async function finish(r) {
    for (const cancel of r.pending) cancel();
    releaseMic(r);
    if (!r.recorder) { closeRecord(r); throw cancelled(); }
    try {
      if (r.recorder.state === "recording" && !r.closed) {
        if (r.pendingInk) await Promise.race([r.pendingInk, new Promise(resolve => setTimeout(resolve, 100))]);
        if (!r.closed) {
          draw(r);
          r.output.getVideoTracks()[0].requestFrame?.();
          // Give Chromium a compositor tick to commit the pen-up frame.
          await new Promise(resolve => setTimeout(resolve, 45));
        }
      }
    } finally {
      releaseEncoder(r);
    }
    await deadline(r.ended, 5000, "录屏结束超时。");
    await deadline(r.writes, 15000, "录屏文件写入超时。");
    await finishSpeech(r);
    if (r.failure) throw r.failure;
    if (!r.bytes) throw new Error("没有生成有效的录屏数据。");
  }

  function stop() {
    const r = live?.record;
    if (!r) return Promise.resolve();
    r.stopping = true;
    return r.finished ??= finish(r).catch(error => {
      r.abandoned = true;
      throw error;
    });
  }

  // For forced teardown or closing a preview. Normal stop drains writes first.
  function dispose() {
    const s = live;
    if (!s) return;
    live = null;
    s.closed = true;
    for (const cancel of s.pending) cancel();
    const r = s.record;
    if (r) {
      r.abandoned = true;
      releaseEncoder(r);
    }
    if (s.screen !== r?.screen) closeScreen(s.screen);
  }

  return { begin, frame, start, pause, stop, dispose, marks };
}

// Same bundled file, loaded in the audio rendering thread only for dictation.
// No buffered tail is kept on this side when the recorder pauses or stops.
if (typeof AudioWorkletProcessor !== "undefined") {
  registerProcessor("mic-pcm", class extends AudioWorkletProcessor {
    process(inputs) {
      const mono = inputs[0]?.[0];
      if (mono) this.port.postMessage(mono);
      return true;
    }
  });
}
if (typeof window !== "undefined") window.createWindowsMedia = createWindowsMedia;
if (typeof module !== "undefined") module.exports = { createWindowsMedia };
