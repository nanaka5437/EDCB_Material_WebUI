// BS4K is delivered as remuxed MPEG-TS. Keep TS-Live's demux, audio and
// subtitles, but decode Annex B HEVC with WebCodecs on the GPU.
class TsLive4K {
  static isBroadcast(url) {
    const id = new URL(url, location.href).searchParams.get('id');
    return /^11-\d+-\d+$/.test(id) && !id.endsWith('-102'); // exclude BS8K
  }

  static config = {
    codec: 'hev1.2.4.L153.90', codedWidth: 3840, codedHeight: 2160,
    hardwareAcceleration: 'prefer-hardware', optimizeForLatency: true
  };

  static async supported() {
    if (!window.VideoDecoder || !window.GPUDevice?.prototype.importExternalTexture) return false;
    try {
      return (await VideoDecoder.isConfigSupported(this.config)).supported;
    } catch (error) {
      console.warn('HEVC capability check failed', error);
      return false;
    }
  }

  constructor(mod, canvas, device, onError) {
    this.mod = mod;
    this.frames = [];
    this.raf = null;
    this.drawn = 0;
    this.context = canvas.getContext('webgpu');
    this.device = device;
    this.onError = onError;
    mod.resizeSwapChain(3840, 2160);
    const shader = device.createShaderModule({code: `
      @group(0) @binding(0) var image: texture_external;
      @group(0) @binding(1) var smp: sampler;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
        let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
        return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
      }
      @fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
        return textureSampleBaseClampToEdge(image, smp, p.xy / vec2f(3840, 2160));
      }`});
    this.pipeline = device.createRenderPipeline({
      layout: 'auto', vertex: {module: shader, entryPoint: 'vs'},
      fragment: {module: shader, entryPoint: 'fs', targets: [{format: 'bgra8unorm'}]}
    });
    this.layout = this.pipeline.getBindGroupLayout(0);
    this.sampler = device.createSampler({minFilter: 'linear', magFilter: 'linear'});
    this.decoder = new VideoDecoder({
      output: frame => {
        if (this.closed) return frame.close();
        this.frames.push(frame);
        // TS-Live can send 0.5 s ahead. Bound the number of GPU surfaces.
        if (this.frames.length > 45) this.frames.shift().close();
        if (this.raf === null && !this.isPaused) this.raf = requestAnimationFrame(this.tick);
      },
      error: error => this.fail(error)
    });
    this.decoder.configure(TsLive4K.config);
    mod.setVideoAuCallback((data, pts, key) => {
      if (this.closed || (!this.started && !key)) return;
      // After a suspended tab or a PTS wrap, do not keep old pictures or
      // feed an unbounded backlog to the hardware decoder.
      if (this.decoder.decodeQueueSize > 90 ||
          (pts >= 0 && this.timestamp != null && Math.abs(pts * 1e6 - this.timestamp) > 2e6)) {
        this.decoder.reset();
        this.decoder.configure(TsLive4K.config);
        for (const frame of this.frames) frame.close();
        this.frames.length = 0;
        this.timestamp = null;
        this.started = false;
        if (!key) return;
      }
      this.started = true;
      this.timestamp = pts >= 0 ? Math.round(pts * 1e6) : (this.timestamp || 0) + 16683;
      try {
        this.decoder.decode(new EncodedVideoChunk({
          type: key ? 'key' : 'delta', timestamp: this.timestamp, data: new Uint8Array(data)
        }));
      } catch (error) { this.fail(error); }
    });
    mod.setWebCodecsMode(true);
    this.tick = () => {
      if (this.closed) return;
      this.raf = null;
      if (!this.frames.length || this.isPaused) return;
      this.raf = requestAnimationFrame(this.tick);
      const clock = mod.getAudioPlaybackTime();
      if (clock < 0) return;
      // Allow one refresh of jitter. Drop stale frames only when falling behind.
      const pts = clock * 1e6;
      const frame = TsLive4K.takeFrame(this.frames, pts);
      if (!frame) return;
      try { this.draw(frame); }
      catch (error) { this.fail(error); }
      finally { frame.close(); }
    };
  }

  static takeFrame(frames, pts) {
    // Timestamps are microseconds. BS4K is 60000/1001 frames per second.
    const period = 1e6 * 1001 / 60000;
    if (!frames.length || frames[0].timestamp > pts + period) return;
    while (frames.length > 1 && frames[1].timestamp < pts - 2 * period)
      frames.shift().close();
    return frames.shift();
  }

  set paused(value) {
    this.isPaused = value;
    if (!value && !this.closed && this.frames.length && this.raf === null)
      this.raf = requestAnimationFrame(this.tick);
  }

  draw(frame) {
    const {device, pipeline, context} = this;
    const group = device.createBindGroup({
      layout: this.layout,
      entries: [
        {binding: 0, resource: device.importExternalTexture({source: frame})},
        {binding: 1, resource: this.sampler}
      ]
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({colorAttachments: [{
      view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store'
    }]});
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
    this.drawn++;
  }

  fail(error) {
    if (this.closed) return;
    this.close();
    this.onError(error);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.mod.setVideoAuCallback(null);
    this.mod.setWebCodecsMode(false);
    if (this.decoder.state !== 'closed') this.decoder.close();
    for (const frame of this.frames) frame.close();
    this.frames.length = 0;
    this.mod.resizeSwapChain(1920, 1080);
  }
}
