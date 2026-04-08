import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket } from 'mediabunny';
import { VidiRenderer2D } from '../engine/VidiRenderer2D';
import type { MidiRenderData } from '../engine/VidiRenderer2D';

interface WorkerOptions {
  width: number;
  height: number;
  exportWidth?: number;
  exportHeight?: number;
  exportBitrateMbps?: number;
  fps: number;
  backgroundColor: number;
  backgroundImageOpacity?: number;
  backgroundFrameAspect?: number;
  scrollSpeed: number;
  backgroundImageBitmap?: ImageBitmap | null;
  introDelay: number;
  trackColors?: Record<number, number>;
  noteHeight?: number;
  pitchMin?: number;
  pitchMax?: number;
  mutedTracks?: Record<number, boolean>;
  markerShape?: 'rect' | 'diamond' | 'heart' | 'none';
  defaultMarkerShape?: 'rect' | 'diamond' | 'heart' | 'none';
  trackMarkerShapes?: Record<number, 'rect' | 'diamond' | 'heart' | 'none'>;
  trackLineStyles?: Record<number, 'solid' | 'outline' | 'gradient' | 'dashed'>;
  perspectiveAmount?: number;
  trackOrder?: Record<number, number>;
  showPlayheadLine?: boolean;
  noteLineStyle?: 'solid' | 'outline' | 'gradient' | 'dashed';
  noteRoundness?: number;
  noteRippleStyle?: 'none' | 'ring' | 'spark' | 'flare';
  ambientEnabled?: boolean;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  ambientDirection?: 'top_down' | 'right_left';
  bloomEnabled?: boolean;
  bloomIntensity?: number;
  bloomRadius?: number;
  offsetTime?: number;
  cameraReactionEnabled?: boolean;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  cameraReactionDecay?: number;
  cameraReactionSourceTrack?: number | null;
  cameraReactionPeriodic?: 'off' | 'quarter' | 'bar';
}

self.onmessage = async (e: MessageEvent) => {
  const { options, midiData, audioData, type } = e.data as {
    options: WorkerOptions;
    midiData: MidiRenderData & { duration: number };
    audioData: { sampleRate: number; channels: Float32Array[] } | null;
    type: 'mp4' | 'webm';
  };

  try {
    const worldWidth = options.width || 1280;
    const worldHeight = options.height || 720;
    const outputWidth = options.exportWidth || worldWidth;
    const outputHeight = options.exportHeight || worldHeight;
    const worldCanvas = new OffscreenCanvas(worldWidth, worldHeight);
    const worldCtx = worldCanvas.getContext('2d');
    if (!worldCtx) throw new Error("Failed to get world 2D context");
    const outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
    const outputCtx = outputCanvas.getContext('2d');
    if (!outputCtx) throw new Error("Failed to get output 2D context");

    const renderer = new VidiRenderer2D({
      width: worldWidth,
      height: worldHeight,
      backgroundColor: options.backgroundColor,
      backgroundImageOpacity: options.backgroundImageOpacity,
      backgroundFrameAspect: options.backgroundFrameAspect,
      scrollSpeed: options.scrollSpeed,
      backgroundImageBitmap: options.backgroundImageBitmap,
      introDelay: options.introDelay,
      trackColors: options.trackColors,
      noteHeight: options.noteHeight,
      pitchMin: options.pitchMin,
      pitchMax: options.pitchMax,
      mutedTracks: options.mutedTracks,
      markerShape: options.markerShape,
      defaultMarkerShape: options.defaultMarkerShape,
      trackMarkerShapes: options.trackMarkerShapes,
      trackLineStyles: options.trackLineStyles,
      perspectiveAmount: options.perspectiveAmount,
      trackOrder: options.trackOrder,
      showPlayheadLine: options.showPlayheadLine,
      noteLineStyle: options.noteLineStyle,
      noteRoundness: options.noteRoundness,
      noteRippleStyle: options.noteRippleStyle,
      ambientEnabled: options.ambientEnabled,
      ambientParticleAmount: options.ambientParticleAmount,
      ambientParticleSize: options.ambientParticleSize,
      ambientDriftSpeed: options.ambientDriftSpeed,
      ambientOpacity: options.ambientOpacity,
      ambientDirection: options.ambientDirection,
      bloomEnabled: options.bloomEnabled,
      bloomIntensity: options.bloomIntensity,
      bloomRadius: options.bloomRadius,
      offsetTime: options.offsetTime,
      cameraReactionEnabled: options.cameraReactionEnabled,
      cameraReactionPunch: options.cameraReactionPunch,
      cameraReactionShake: options.cameraReactionShake,
      cameraReactionDecay: options.cameraReactionDecay,
      cameraReactionSourceTrack: options.cameraReactionSourceTrack,
      cameraReactionPeriodic: options.cameraReactionPeriodic,
    });

    const target = new BufferTarget();
    const output = new Output({
      format: type === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
      target
    });

    // 1. Setup Video
    const videoSource = new EncodedVideoPacketSource(type === 'mp4' ? 'avc' : 'vp9');
    output.addVideoTrack(videoSource, { frameRate: options.fps || 30 });

    // 2. Setup Audio (if exists)
    let audioSource: EncodedAudioPacketSource | null = null;
    let audioEncoder: AudioEncoder | null = null;
    if (audioData) {
        audioSource = new EncodedAudioPacketSource(type === 'mp4' ? 'aac' : 'opus');
        // @ts-expect-error mediabunny types don't include sampleRate/numberOfChannels but they're required at runtime
        output.addAudioTrack(audioSource, { sampleRate: audioData.sampleRate, numberOfChannels: audioData.channels.length });

        audioEncoder = new AudioEncoder({
            output: (chunk, meta) => {
                const packet = EncodedPacket.fromEncodedChunk(chunk);
                audioSource?.add(packet, meta);
            },
            error: (e) => self.postMessage({ error: `AudioEncoder Error: ${e.message}` })
        });

        audioEncoder.configure({
            codec: type === 'mp4' ? 'mp4a.40.2' : 'opus', 
            sampleRate: audioData.sampleRate,
            numberOfChannels: audioData.channels.length,
            bitrate: 128000
        });
    }

    await output.start();

    // 3. Video Encoder
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
          const packet = EncodedPacket.fromEncodedChunk(chunk);
          videoSource.add(packet, meta);
      },
      error: (e) => self.postMessage({ error: `VideoEncoder Error: ${e.message}` })
    });

    const fps = options.fps || 30;
    const exportBitrate = Math.round(Math.max(2, Math.min(80, options.exportBitrateMbps ?? 8)) * 1_000_000);

    videoEncoder.configure({
      codec: type === 'mp4' ? 'avc1.640029' : 'vp09.00.10.08',
      width: outputWidth,
      height: outputHeight,
      bitrate: exportBitrate,
      framerate: fps,
    });

    const introDelay = Math.max(0, options.introDelay || 0);
    const midiDuration = midiData?.duration || 10;
    // Audio and MIDI both start at t = introDelay in the output video timeline
    const audioFileDuration = audioData ? (audioData.channels[0].length / audioData.sampleRate) : 0;
    const totalDuration = introDelay + Math.max(audioFileDuration, midiDuration);
    const totalFrames = Math.ceil(fps * totalDuration);

    // 4. Encode Audio with Intro silence prefix
    if (audioEncoder && audioData) {
        const sampleRate = audioData.sampleRate;
        const numberOfChannels = audioData.channels.length;

        const silenceSamples = Math.floor(introDelay * sampleRate);
        const originalLength = audioData.channels[0].length;
        const newLength = silenceSamples + originalLength;
        const finalSamples: Float32Array<ArrayBuffer> = new Float32Array(newLength * numberOfChannels);

        for (let i = 0; i < originalLength; i++) {
            for (let ch = 0; ch < numberOfChannels; ch++) {
                finalSamples[(silenceSamples + i) * numberOfChannels + ch] = audioData.channels[ch][i];
            }
        }

        if (finalSamples.length > 0) {
            const data = new AudioData({
                format: 'f32', 
                sampleRate: sampleRate,
                numberOfChannels: numberOfChannels,
                numberOfFrames: finalSamples.length / numberOfChannels,
                timestamp: 0,
                data: finalSamples
            });
            audioEncoder.encode(data);
            data.close();
            await audioEncoder.flush();
        }
    }

    // 5. Render Video frames
    const worldAspect = worldWidth / worldHeight;
    const outputAspect = outputWidth / outputHeight;
    let cropW = worldWidth;
    let cropH = worldHeight;
    if (worldAspect > outputAspect) {
      cropW = worldHeight * outputAspect;
      cropH = worldHeight;
    } else if (worldAspect < outputAspect) {
      cropW = worldWidth;
      cropH = worldWidth / outputAspect;
    }
    const cropX = (worldWidth - cropW) * 0.5;
    const cropY = (worldHeight - cropH) * 0.5;

    for (let i = 0; i < totalFrames; i++) {
        // Backpressure: yield if encoder queue is backed up
        while (videoEncoder.encodeQueueSize > 10) {
            await new Promise<void>(resolve => setTimeout(resolve, 0));
        }

        const videoTime = i / fps;
        // Un-clamped so notes scroll in during the intro phase (matches preview)
        renderer.renderFrame(worldCtx, videoTime - introDelay + (options.offsetTime || 0), midiData);
        outputCtx.clearRect(0, 0, outputWidth, outputHeight);
        outputCtx.drawImage(
          worldCanvas,
          cropX, cropY, cropW, cropH,
          0, 0, outputWidth, outputHeight
        );

        // Compute per-frame to avoid cumulative rounding error
        const timestamp = Math.round(i * 1_000_000 / fps);
        const nextTimestamp = Math.round((i + 1) * 1_000_000 / fps);
        const duration = nextTimestamp - timestamp;
        const frame = new VideoFrame(outputCanvas, { timestamp, duration });
        videoEncoder.encode(frame);
        frame.close();

        if (i % 20 === 0) {
            self.postMessage({ progress: i / totalFrames });
        }
    }

    await videoEncoder.flush();
    
    // Close sources
    videoSource.close();
    if (audioSource) audioSource.close();
    
    await output.finalize();

    const blob = new Blob([target.buffer || new ArrayBuffer(0)], { 
        type: type === 'mp4' ? 'video/mp4' : 'video/webm' 
    });

    self.postMessage({ blob, status: 'complete' });
    
  } catch (err: unknown) {
    console.error("Worker Global Error:", err);
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ error: `Logic Error: ${message}` });
  }
};
