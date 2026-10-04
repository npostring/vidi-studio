import {
    Output,
    Mp4OutputFormat,
    WebMOutputFormat,
    BufferTarget,
    EncodedVideoPacketSource,
    EncodedAudioPacketSource,
    EncodedPacket,
} from 'mediabunny';
import { DOMAdapter, RendererType, WebWorkerAdapter } from 'pixi.js';
import { VidiRenderer2D } from '../engine/VidiRenderer2D';
import { VidiRenderer } from '../engine/VidiRenderer';
import type { MidiRenderData } from '../engine/VidiRenderer2D';
import type { ExportRenderOptions } from '../engine/renderOptions';
import { getElementFontName, getGoogleFontCssUrl, isGoogleFontFamily } from '../engine/elementFonts';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';

const loadExportFonts = async (families: Array<string | undefined>) => {
    const requested = [...new Set(families
        .filter((family): family is string => typeof family === 'string' && isGoogleFontFamily(family))
        .map(getElementFontName))];
    if (requested.length === 0) return;
    const fontSet = (self as typeof self & { fonts?: FontFaceSet }).fonts;
    if (!fontSet || typeof FontFace === 'undefined') {
        throw new Error(`Google Font loading is unavailable in the export worker (${requested.join(', ')})`);
    }
    try {
        const response = await fetch(getGoogleFontCssUrl(requested));
        if (!response.ok) {
            throw new Error(`Google Fonts returned HTTP ${response.status}`);
        }
        const css = await response.text();
        const faces = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)];
        await Promise.all(faces.map(async ([, block]) => {
            const family = block.match(/font-family:\s*['"]([^'"]+)['"]/)?.[1];
            const source = block.match(/src:\s*url\(([^)]+)\)/)?.[1]?.replace(/['"]/g, '');
            if (!family || !source || !requested.includes(family)) return;
            const weight = block.match(/font-weight:\s*([^;]+)/)?.[1].trim() ?? '400';
            const unicodeRange = block.match(/unicode-range:\s*([^;]+)/)?.[1].trim();
            const font = new FontFace(family, `url(${source})`, { weight, unicodeRange });
            await font.load();
            fontSet.add(font);
        }));
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to load Google Fonts (${requested.join(', ')}): ${reason}`);
    }
};

const getVideoCodec = (
    type: 'mp4' | 'webm',
    width: number,
    height: number,
    bitrate: number,
    fps: number,
) => {
    if (type === 'mp4') {
        const macroblocks = Math.ceil(width / 16) * Math.ceil(height / 16);
        const macroblocksPerSecond = macroblocks * fps;
        const level = [
            { id: '29', maxMacroblocks: 8_192, maxMacroblocksPerSecond: 245_760, maxBitrate: 50_000_000 },
            { id: '2A', maxMacroblocks: 8_704, maxMacroblocksPerSecond: 522_240, maxBitrate: 50_000_000 },
            { id: '32', maxMacroblocks: 22_080, maxMacroblocksPerSecond: 589_824, maxBitrate: 135_000_000 },
        ].find(candidate => (
            macroblocks <= candidate.maxMacroblocks
            && macroblocksPerSecond <= candidate.maxMacroblocksPerSecond
            && bitrate <= candidate.maxBitrate
        ));

        return `avc1.6400${level?.id ?? '32'}`;
    }

    const pictureSize = width * height;
    const level = [
        { id: '40', maxPictureSize: 2_228_224, maxBitrate: 18_000_000 },
        { id: '41', maxPictureSize: 2_228_224, maxBitrate: 30_000_000 },
        { id: '50', maxPictureSize: 8_912_896, maxBitrate: 60_000_000 },
        { id: '51', maxPictureSize: 8_912_896, maxBitrate: 120_000_000 },
    ].find(candidate => pictureSize <= candidate.maxPictureSize && bitrate <= candidate.maxBitrate);

    return `vp09.00.${level?.id ?? '52'}.08`;
};

self.onmessage = async (e: MessageEvent) => {
    const { options, midiData, audioData, type } = e.data as {
        options: ExportRenderOptions;
        midiData: MidiRenderData & { duration: number };
        audioData: { sampleRate: number; channels: Float32Array[]; duration: number } | null;
        type: 'mp4' | 'webm';
    };

    let videoEncoder: VideoEncoder | null = null;
    let audioEncoder: AudioEncoder | null = null;
    let previewRenderer: VidiRenderer | null = null;

    try {
        const reportProgress = (progress: number) => self.postMessage({ progress });
        reportProgress(0.03);
        const outputWidth = options.exportWidth || WORLD_WIDTH;
        const outputHeight = options.exportHeight || WORLD_HEIGHT;
        const usePreviewRenderer = options.usePreviewRendererForExport === true;
        if (usePreviewRenderer && typeof OffscreenCanvas === 'undefined') {
            throw new Error('Preview renderer export requires OffscreenCanvas and a GPU renderer');
        }
        const outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
        const outputCtx = usePreviewRenderer ? null : outputCanvas.getContext('2d');
        if (!usePreviewRenderer && !outputCtx) throw new Error("Failed to get output 2D context");

        await loadExportFonts([
            options.titleEnabled && options.titleText?.trim() ? options.titleFontFamily : undefined,
            options.chordEnabled && options.chordTrackIds?.length ? options.chordFontFamily : undefined,
        ]);
        reportProgress(0.04);
        const renderer2D = usePreviewRenderer ? null : new VidiRenderer2D({
          ...options,
          width: outputWidth,
          height: outputHeight,
        });
        if (usePreviewRenderer) {
            try {
                DOMAdapter.set(WebWorkerAdapter);
                previewRenderer = new VidiRenderer({
                    ...options,
                    width: WORLD_WIDTH,
                    height: WORLD_HEIGHT,
                });
                await previewRenderer.init(outputCanvas);
                previewRenderer.setViewportSize(outputWidth, outputHeight);
                if (!previewRenderer.renderer) throw new Error('Pixi renderer initialization returned no renderer');
                if (previewRenderer.renderer.type !== RendererType.WEBGL) {
                    throw new Error('Pixi WebGL renderer is unavailable');
                }
            } catch (error) {
                previewRenderer?.destroy();
                previewRenderer = null;
                const reason = error instanceof Error ? error.message : String(error);
                throw new Error(`Preview renderer export is unavailable: ${reason}`);
            }
        }

        const target = new BufferTarget();
        const output = new Output({
            format: type === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
            target
        });

        const videoSource = new EncodedVideoPacketSource(type === 'mp4' ? 'avc' : 'vp9');
        output.addVideoTrack(videoSource, { frameRate: options.fps || 30 });
        let videoPacketWritePromise = Promise.resolve();

        let audioSource: EncodedAudioPacketSource | null = null;
        let audioPacketWritePromise = Promise.resolve();
        if (audioData) {
            audioSource = new EncodedAudioPacketSource(type === 'mp4' ? 'aac' : 'opus');
            // @ts-expect-error mediabunny types
            output.addAudioTrack(audioSource, { sampleRate: audioData.sampleRate, numberOfChannels: audioData.channels.length });

            audioEncoder = new AudioEncoder({
                output: (chunk, meta) => {
                    const packet = EncodedPacket.fromEncodedChunk(chunk);
                    audioPacketWritePromise = audioPacketWritePromise.then(() => audioSource!.add(packet, meta));
                },
                error: (e) => self.postMessage({ error: `AudioEncoder Error: ${e.message}` })
            });

            audioEncoder.configure({
                codec: type === 'mp4' ? 'mp4a.40.2' : 'opus',
                sampleRate: audioData.sampleRate,
                numberOfChannels: audioData.channels.length,
                bitrate: type === 'webm' ? 320000 : 192000,
                ...(type === 'webm' ? { opus: { complexity: 10 } } : {}),
            });
        }

        await output.start();
        reportProgress(0.05);

        videoEncoder = new VideoEncoder({
            output: (chunk, meta) => {
                const packet = EncodedPacket.fromEncodedChunk(chunk);
                videoPacketWritePromise = videoPacketWritePromise.then(() => videoSource.add(packet, meta));
            },
            error: (e) => self.postMessage({ error: `VideoEncoder Error: ${e.message}` })
        });

        const fps = options.fps || 30;
        const exportBitrate = Math.round(Math.max(2, Math.min(80, options.exportBitrateMbps ?? 8)) * 1_000_000);
        const videoCodec = getVideoCodec(type, outputWidth, outputHeight, exportBitrate, fps);

        videoEncoder.configure({
            codec: videoCodec,
            width: outputWidth,
            height: outputHeight,
            bitrate: exportBitrate,
            framerate: fps,
            hardwareAcceleration: 'no-preference',
        });

        const introDelay = Number.isFinite(options.introDelay) ? options.introDelay : 0;
        const midiDuration = midiData?.duration || 10;
        const audioFileDuration = audioData ? (audioData.channels[0].length / audioData.sampleRate) : 0;
        const fullDuration = Math.max(0, introDelay + Math.max(audioFileDuration, midiDuration));
        const exportStart = Math.max(0, Math.min(fullDuration, Number.isFinite(options.exportStartTime) ? options.exportStartTime as number : 0));
        const requestedEnd = Number.isFinite(options.exportEndTime) ? options.exportEndTime as number : fullDuration;
        const exportEnd = Math.max(exportStart, Math.min(fullDuration, requestedEnd));
        const totalDuration = exportEnd - exportStart;
        const fadeIn = Math.max(0, typeof options.exportFadeIn === 'number' && Number.isFinite(options.exportFadeIn) ? options.exportFadeIn : 0);
        const fadeOut = Math.max(0, typeof options.exportFadeOut === 'number' && Number.isFinite(options.exportFadeOut) ? options.exportFadeOut : 0);
        const totalFrames = Math.max(1, Math.ceil(fps * totalDuration));
        const keyFrameIntervalSeconds = 2;
        const keyFrameIntervalFrames = Math.max(1, Math.round(fps * keyFrameIntervalSeconds));

        const audioPromise = (async () => {
            if (audioEncoder && audioData) {
                const sampleRate = audioData.sampleRate;
                const numberOfChannels = audioData.channels.length;
                const originalLength = audioData.channels[0].length;
                const totalAudioFrames = Math.ceil(totalDuration * sampleRate);
                // Convert the range origin once. Per-sample float multiplication can
                // round just below an integer and duplicate/drop samples.
                const sourceStartFrame = Math.round((exportStart - introDelay) * sampleRate);
                const framesPerChunk = 16384;

                for (let frameStart = 0; frameStart < totalAudioFrames; frameStart += framesPerChunk) {
                    const chunkFrames = Math.min(framesPerChunk, totalAudioFrames - frameStart);
                    const chunk = new Float32Array(chunkFrames * numberOfChannels);
                    for (let i = 0; i < chunkFrames; i++) {
                        const globalFrame = frameStart + i;
                        const srcFrame = sourceStartFrame + globalFrame;
                        if (srcFrame < 0 || srcFrame >= originalLength) continue;
                        for (let ch = 0; ch < numberOfChannels; ch++) {
                            chunk[i * numberOfChannels + ch] = audioData.channels[ch][srcFrame];
                        }
                        const rangeTime = globalFrame / sampleRate;
                        const fadeInGain = fadeIn > 0 ? Math.max(0, Math.min(1, rangeTime / fadeIn)) : 1;
                        const fadeOutGain = fadeOut > 0 ? Math.max(0, Math.min(1, (totalDuration - rangeTime) / fadeOut)) : 1;
                        const gain = Math.min(fadeInGain, fadeOutGain);
                        if (gain < 1) {
                            for (let ch = 0; ch < numberOfChannels; ch++) {
                                chunk[i * numberOfChannels + ch] *= gain;
                            }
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
                if (audioEncoder) {
                    await audioEncoder.flush();
                    await audioPacketWritePromise;
                }
            }
        })();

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

            const videoTime = exportStart + i / fps;
            const renderTime = videoTime - introDelay + (options.offsetTime || 0);
            if (previewRenderer) {
                previewRenderer.renderFrame(renderTime, midiData, audioData?.duration, true, exportStart, exportEnd);
            } else {
                renderer2D!.renderFrame(outputCtx!, renderTime, midiData, audioData?.duration, true, exportStart, exportEnd);
            }

            const timestamp = Math.round(i * 1_000_000 / fps);
            const duration = Math.round(1_000_000 / fps);

            const frame = new VideoFrame(outputCanvas, { timestamp, duration });
            videoEncoder.encode(frame, {
                keyFrame: i === 0 || i % keyFrameIntervalFrames === 0,
            });
            frame.close();

            if (i % 30 === 0 || i === totalFrames - 1) {
                reportProgress(0.05 + (i + 1) / totalFrames * 0.9);
            }
        }

        await videoEncoder.flush();
        await videoPacketWritePromise;
        await audioPromise;

        videoSource.close();
        if (audioSource) audioSource.close();

        await output.finalize();
        previewRenderer?.destroy();
        previewRenderer = null;

        const blob = new Blob([target.buffer || new ArrayBuffer(0)], {
            type: type === 'mp4' ? 'video/mp4' : 'video/webm'
        });

        self.postMessage({ progress: 1.0, blob, status: 'complete' });

    } catch (err: unknown) {
        previewRenderer?.destroy();
        previewRenderer = null;
        const message = err instanceof Error ? err.message : String(err);
        self.postMessage({ error: `Export Failed: ${message}` });
    }
};
