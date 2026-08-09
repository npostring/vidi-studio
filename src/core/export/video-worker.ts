import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket } from 'mediabunny';
import { VidiRenderer2D } from '../engine/VidiRenderer2D';
import type { MidiRenderData } from '../engine/VidiRenderer2D';
import type { ExportRenderOptions } from '../engine/renderOptions';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';

self.onmessage = async (e: MessageEvent) => {
    const { options, midiData, audioData, type } = e.data as {
        options: ExportRenderOptions;
        midiData: MidiRenderData & { duration: number };
        audioData: { sampleRate: number; channels: Float32Array[] } | null;
        type: 'mp4' | 'webm';
    };

    let videoEncoder: VideoEncoder | null = null;
    let audioEncoder: AudioEncoder | null = null;

    try {
        const worldWidth = options.width || WORLD_WIDTH;
        const worldHeight = options.height || WORLD_HEIGHT;
        const outputWidth = options.exportWidth || worldWidth;
        const outputHeight = options.exportHeight || worldHeight;
        const worldCanvas = new OffscreenCanvas(worldWidth, worldHeight);
        const worldCtx = worldCanvas.getContext('2d');
        if (!worldCtx) throw new Error("Failed to get world 2D context");

        const outputCanvas = (worldWidth === outputWidth && worldHeight === outputHeight)
            ? worldCanvas
            : new OffscreenCanvas(outputWidth, outputHeight);
        const outputCtx = (outputCanvas === worldCanvas) ? worldCtx : outputCanvas.getContext('2d');
        if (!outputCtx) throw new Error("Failed to get output 2D context");

        const renderer = new VidiRenderer2D({
            ...options,
            width: worldWidth,
            height: worldHeight,
        });

        const target = new BufferTarget();
        const output = new Output({
            format: type === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
            target
        });

        const videoSource = new EncodedVideoPacketSource(type === 'mp4' ? 'avc' : 'vp9');
        output.addVideoTrack(videoSource, { frameRate: options.fps || 30 });

        let audioSource: EncodedAudioPacketSource | null = null;
        if (audioData) {
            audioSource = new EncodedAudioPacketSource(type === 'mp4' ? 'aac' : 'opus');
            // @ts-expect-error mediabunny types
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
                bitrate: 192000
            });
        }

        await output.start();

        videoEncoder = new VideoEncoder({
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
            hardwareAcceleration: 'no-preference',
        });

        const introDelay = Number.isFinite(options.introDelay) ? options.introDelay : 0;
        const midiDuration = midiData?.duration || 10;
        const audioFileDuration = audioData ? (audioData.channels[0].length / audioData.sampleRate) : 0;
        const totalDuration = Math.max(0, introDelay + Math.max(audioFileDuration, midiDuration));
        const totalFrames = Math.ceil(fps * totalDuration);

        const audioPromise = (async () => {
            if (audioEncoder && audioData) {
                const sampleRate = audioData.sampleRate;
                const numberOfChannels = audioData.channels.length;
                const originalLength = audioData.channels[0].length;
                const silenceSamples = Math.floor(Math.max(0, introDelay) * sampleRate);
                const sourceStartSamples = Math.min(
                    originalLength,
                    Math.floor(Math.max(0, -introDelay) * sampleRate),
                );
                const totalAudioFrames = silenceSamples + Math.max(0, originalLength - sourceStartSamples);
                const framesPerChunk = 16384;

                for (let frameStart = 0; frameStart < totalAudioFrames; frameStart += framesPerChunk) {
                    const chunkFrames = Math.min(framesPerChunk, totalAudioFrames - frameStart);
                    const chunk = new Float32Array(chunkFrames * numberOfChannels);
                    for (let i = 0; i < chunkFrames; i++) {
                        const globalFrame = frameStart + i;
                        const srcFrame = globalFrame - silenceSamples + sourceStartSamples;
                        if (srcFrame < 0 || srcFrame >= originalLength) continue;
                        for (let ch = 0; ch < numberOfChannels; ch++) {
                            chunk[i * numberOfChannels + ch] = audioData.channels[ch][srcFrame];
                        }
                    }

                    const timestamp = Math.round((frameStart * 1_000_000) / sampleRate);
                    const data = new AudioData({
                        format: 'f32',
                        sampleRate,
                        numberOfChannels,
                        numberOfFrames: chunkFrames,
                        timestamp,
                        data: chunk,
                    });
                    audioEncoder.encode(data);
                    data.close();

                    // Limit audio encoder queue to prevent memory spikes on long songs
                    while (audioEncoder.encodeQueueSize > 60) {
                        await new Promise(r => setTimeout(r, 2));
                    }

                    if (frameStart % (framesPerChunk * 8) === 0) {
                        await new Promise(r => setTimeout(r, 0));
                    }
                }
                await audioEncoder.flush();
            }
        })();

        const worldAspect = worldWidth / worldHeight;
        const outputAspect = outputWidth / outputHeight;
        const needsCropResize = worldCanvas !== outputCanvas;

        let cropW = worldWidth, cropH = worldHeight, cropX = 0, cropY = 0;
        if (needsCropResize) {
            if (worldAspect > outputAspect) {
                cropW = worldHeight * outputAspect; cropH = worldHeight;
            } else {
                cropW = worldWidth; cropH = worldWidth / outputAspect;
            }
            cropX = (worldWidth - cropW) * 0.5;
            cropY = (worldHeight - cropH) * 0.5;
        }

        for (let i = 0; i < totalFrames; i++) {
            // Wait strictly if the encoder queue grows too large (prevents OOM on varied environments).
            // A threshold of 60 allows maximum encoder utilization (~500MB RAM max) without stalling.
            while (videoEncoder.encodeQueueSize > 60) {
                await new Promise(r => setTimeout(r, 2));
            }
            
            // Yield occasionally to prevent the worker event loop from starving
            if (i % 30 === 0) {
                await new Promise(r => setTimeout(r, 0));
            }

            const videoTime = i / fps;
            renderer.renderFrame(worldCtx, videoTime - introDelay + (options.offsetTime || 0), midiData);

            const timestamp = Math.round(i * 1_000_000 / fps);
            const duration = Math.round(1_000_000 / fps);

            if (needsCropResize) {
                outputCtx.drawImage(worldCanvas, cropX, cropY, cropW, cropH, 0, 0, outputWidth, outputHeight);
            }

            const frame = new VideoFrame(outputCanvas, { timestamp, duration });
            videoEncoder.encode(frame);
            frame.close();

            if (i % 30 === 0) {
                self.postMessage({ progress: (i / totalFrames) });
            }
        }

        await videoEncoder.flush();
        await audioPromise;

        videoSource.close();
        if (audioSource) audioSource.close();

        await output.finalize();

        const blob = new Blob([target.buffer || new ArrayBuffer(0)], {
            type: type === 'mp4' ? 'video/mp4' : 'video/webm'
        });

        self.postMessage({ progress: 1.0, blob, status: 'complete' });

    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        self.postMessage({ error: `Export Failed: ${message}` });
    }
};
