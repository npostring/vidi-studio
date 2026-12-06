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
import { VidiRenderer } from '../engine/VidiRenderer';
import type { ExportRenderOptions, MidiRenderData } from '../engine/renderOptions';
import { getElementFontName, getGoogleFontCssUrl, isGoogleFontFamily } from '../engine/elementFonts';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';
import { waitForEncoderQueue } from './encoderQueue';
import {
    ensureEvenDimension,
    resolveAudioEncoderConfig,
    resolveVideoEncoderConfig,
} from './exportCapabilities';

const loadExportFonts = async (families: Array<string | undefined>) => {
    const requested = [...new Set(families
        .filter((family): family is string => typeof family === 'string' && isGoogleFontFamily(family))
        .map(getElementFontName))];
    if (requested.length === 0) return;
    const fontSet = (self as typeof self & { fonts?: FontFaceSet }).fonts;
    if (!fontSet || typeof FontFace === 'undefined') {
        console.warn(`Google Font loading is unavailable in export worker (${requested.join(', ')}); falling back to system font.`);
        return;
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
        // When offline or on network error, fall back to system fonts just like preview and continue exporting
        console.warn(`Failed to load Google Fonts (${requested.join(', ')}), falling back to system font:`, error);
    }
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
    let renderer: VidiRenderer | null = null;
    let outputCanvas: OffscreenCanvas | null = null;
    let handleContextLost: ((event: Event) => void) | null = null;
    let fatalError: Error | null = null;

    const recordFatalError = (err: unknown) => {
        if (!fatalError) {
            fatalError = err instanceof Error ? err : new Error(String(err));
        }
    };
    const throwIfAborted = () => {
        if (fatalError) throw fatalError;
    };

    try {
        const reportProgress = (progress: number) => self.postMessage({ progress });
        reportProgress(0.03);
        if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined' || typeof VideoFrame === 'undefined' || typeof AudioData === 'undefined') {
            throw new Error('WebCodecs API is unavailable in this browser. Please use a modern desktop browser.');
        }
        const outputWidth = ensureEvenDimension(options.exportWidth || WORLD_WIDTH);
        const outputHeight = ensureEvenDimension(options.exportHeight || WORLD_HEIGHT);
        if (typeof OffscreenCanvas === 'undefined') {
            throw new Error('Video export requires OffscreenCanvas and WebGL support in this browser');
        }
        outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
        handleContextLost = (event: Event) => {
            event.preventDefault();
            recordFatalError(new Error('WebGL context was lost during export. Please close other tabs or lower the export resolution and try again.'));
        };
        outputCanvas.addEventListener('webglcontextlost', handleContextLost);

        await loadExportFonts([
            options.titleEnabled && options.titleText?.trim() ? options.titleFontFamily : undefined,
            options.chordEnabled && options.chordTrackIds?.length ? options.chordFontFamily : undefined,
        ]);
        reportProgress(0.04);

        try {
            DOMAdapter.set(WebWorkerAdapter);
            renderer = new VidiRenderer({
                ...options,
                width: WORLD_WIDTH,
                height: WORLD_HEIGHT,
            });
            // Enable preserveDrawingBuffer to prevent black VideoFrames right after render() on Safari/WebKit
            await renderer.init(outputCanvas, {
                preserveDrawingBuffer: true,
                powerPreference: 'high-performance',
            });
            renderer.setViewportSize(outputWidth, outputHeight);
            if (!renderer.renderer) throw new Error('Pixi renderer initialization returned no renderer');
            if (renderer.renderer.type !== RendererType.WEBGL) {
                throw new Error('Pixi WebGL renderer is unavailable');
            }
        } catch (error) {
            renderer?.destroy();
            renderer = null;
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`WebGL export renderer is unavailable on this device/browser: ${reason}`);
        }

        const validAudioData = audioData && audioData.channels.length > 0 && audioData.sampleRate > 0
            ? audioData
            : null;
        const introDelay = Number.isFinite(options.introDelay) ? options.introDelay : 0;
        const midiDuration = midiData?.duration || 10;
        const audioFileDuration = validAudioData ? (validAudioData.channels[0].length / validAudioData.sampleRate) : 0;
        const fullDuration = Math.max(0, introDelay + Math.max(audioFileDuration, midiDuration));
        const exportStart = Math.max(0, Math.min(fullDuration, Number.isFinite(options.exportStartTime) ? options.exportStartTime as number : 0));
        const requestedEnd = Number.isFinite(options.exportEndTime) ? options.exportEndTime as number : fullDuration;
        const exportEnd = Math.max(exportStart, Math.min(fullDuration, requestedEnd));
        const totalDuration = exportEnd - exportStart;
        const hasAudioTrack = Boolean(validAudioData && totalDuration > 0);

        const fps = options.fps || 30;
        const exportBitrate = Math.round(Math.max(2, Math.min(80, options.exportBitrateMbps ?? 8)) * 1_000_000);
        const resolvedVideo = await resolveVideoEncoderConfig(type, outputWidth, outputHeight, exportBitrate, fps);
        if (!resolvedVideo) {
            throw new Error(`This browser does not support ${type.toUpperCase()} video encoding for ${outputWidth}x${outputHeight}@${fps}fps.`);
        }

        const resolvedAudio = hasAudioTrack && validAudioData
            ? await resolveAudioEncoderConfig(type, validAudioData.sampleRate, validAudioData.channels.length)
            : null;
        if (hasAudioTrack && validAudioData && !resolvedAudio) {
            throw new Error(`This browser does not support ${type.toUpperCase()} audio encoding (${validAudioData.sampleRate}Hz).`);
        }

        const target = new BufferTarget();
        const output = new Output({
            format: type === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
            target
        });

        const videoSource = new EncodedVideoPacketSource(resolvedVideo.muxerCodec);
        output.addVideoTrack(videoSource, { frameRate: fps });
        let videoPacketWritePromise = Promise.resolve();

        let audioSource: EncodedAudioPacketSource | null = null;
        let audioPacketWritePromise = Promise.resolve();
        const outputAudioChannels = resolvedAudio?.config.numberOfChannels ?? 0;
        if (hasAudioTrack && validAudioData && resolvedAudio) {
            audioSource = new EncodedAudioPacketSource(resolvedAudio.muxerCodec);
            // @ts-expect-error mediabunny types
            output.addAudioTrack(audioSource, { sampleRate: resolvedAudio.config.sampleRate, numberOfChannels: outputAudioChannels });

            audioEncoder = new AudioEncoder({
                output: (chunk, meta) => {
                    const packet = EncodedPacket.fromEncodedChunk(chunk);
                    audioPacketWritePromise = audioPacketWritePromise
                        .then(() => audioSource!.add(packet, meta))
                        .catch(recordFatalError);
                },
                error: (e) => recordFatalError(new Error(`AudioEncoder Error: ${e.message}`)),
            });

            audioEncoder.configure(resolvedAudio.config);
        }

        await output.start();
        reportProgress(0.05);

        videoEncoder = new VideoEncoder({
            output: (chunk, meta) => {
                const packet = EncodedPacket.fromEncodedChunk(chunk);
                videoPacketWritePromise = videoPacketWritePromise
                    .then(() => videoSource.add(packet, meta))
                    .catch(recordFatalError);
            },
            error: (e) => recordFatalError(new Error(`VideoEncoder Error: ${e.message}`)),
        });

        videoEncoder.configure(resolvedVideo.config);

        const fadeIn = Math.max(0, typeof options.exportFadeIn === 'number' && Number.isFinite(options.exportFadeIn) ? options.exportFadeIn : 0);
        const fadeOut = Math.max(0, typeof options.exportFadeOut === 'number' && Number.isFinite(options.exportFadeOut) ? options.exportFadeOut : 0);
        const totalFrames = Math.max(1, Math.ceil(fps * totalDuration));
        const keyFrameIntervalSeconds = 2;
        const keyFrameIntervalFrames = Math.max(1, Math.round(fps * keyFrameIntervalSeconds));

        const audioPromise = (async () => {
            try {
                if (audioEncoder && validAudioData && outputAudioChannels > 0) {
                    const sampleRate = validAudioData.sampleRate;
                    const sourceChannels = validAudioData.channels;
                    const numberOfChannels = outputAudioChannels;
                    const originalLength = sourceChannels[0].length;
                    const totalAudioFrames = Math.ceil(totalDuration * sampleRate);
                    // Convert the range origin once. Per-sample float multiplication can
                    // round just below an integer and duplicate/drop samples.
                    const sourceStartFrame = Math.round((exportStart - introDelay) * sampleRate);
                    const framesPerChunk = 16384;

                    for (let frameStart = 0; frameStart < totalAudioFrames; frameStart += framesPerChunk) {
                        throwIfAborted();
                        const chunkFrames = Math.min(framesPerChunk, totalAudioFrames - frameStart);
                        // Use f32-planar format for broad WebCodecs compatibility including Safari (AudioToolbox) and Firefox
                        const chunk = new Float32Array(chunkFrames * numberOfChannels);
                        for (let i = 0; i < chunkFrames; i++) {
                            const globalFrame = frameStart + i;
                            const srcFrame = sourceStartFrame + globalFrame;
                            if (srcFrame < 0 || srcFrame >= originalLength) continue;
                            const rangeTime = globalFrame / sampleRate;
                            const fadeInGain = fadeIn > 0 ? Math.max(0, Math.min(1, rangeTime / fadeIn)) : 1;
                            const fadeOutGain = fadeOut > 0 ? Math.max(0, Math.min(1, (totalDuration - rangeTime) / fadeOut)) : 1;
                            const gain = Math.min(fadeInGain, fadeOutGain);
                            if (sourceChannels.length <= numberOfChannels) {
                                for (let ch = 0; ch < numberOfChannels; ch++) {
                                    const src = sourceChannels[Math.min(ch, sourceChannels.length - 1)];
                                    chunk[ch * chunkFrames + i] = src[srcFrame] * gain;
                                }
                            } else {
                                // Downmix 3+ channel inputs (e.g. 5.1ch) to stereo to avoid encoder errors
                                let left = 0;
                                let right = 0;
                                for (let ch = 0; ch < sourceChannels.length; ch++) {
                                    const sample = sourceChannels[ch][srcFrame];
                                    if (ch % 2 === 0) left += sample;
                                    else right += sample;
                                }
                                const norm = 1 / Math.ceil(sourceChannels.length / 2);
                                chunk[i] = left * norm * gain;
                                if (numberOfChannels > 1) {
                                    chunk[chunkFrames + i] = right * norm * gain;
                                }
                            }
                        }

                        const timestamp = Math.round((frameStart * 1_000_000) / sampleRate);
                        const data = new AudioData({
                            format: 'f32-planar',
                            sampleRate,
                            numberOfChannels,
                            numberOfFrames: chunkFrames,
                            timestamp,
                            data: chunk,
                        });
                        try {
                            audioEncoder.encode(data);
                        } finally {
                            data.close();
                        }

                        // Limit audio encoder queue to prevent memory spikes on long songs
                        await waitForEncoderQueue(audioEncoder, 'Audio encoder', () => fatalError);

                        if (frameStart % (framesPerChunk * 8) === 0) {
                            await new Promise(r => setTimeout(r, 0));
                        }
                    }
                    throwIfAborted();
                    await audioEncoder.flush();
                    await audioPacketWritePromise;
                    throwIfAborted();
                }
            } catch (err) {
                recordFatalError(err);
                throw err;
            }
        })();

        const videoPromise = (async () => {
            try {
                for (let i = 0; i < totalFrames; i++) {
                    throwIfAborted();
                    // Wait if the encoder queue grows too large (prevents OOM on varied environments).
                    await waitForEncoderQueue(videoEncoder!, 'Video encoder', () => fatalError);

                    // Yield occasionally to prevent the worker event loop from starving
                    if (i % 30 === 0) {
                        await new Promise(r => setTimeout(r, 0));
                    }

                    const videoTime = exportStart + i / fps;
                    const renderTime = videoTime - introDelay + (options.offsetTime || 0);
                    renderer!.renderFrame(renderTime, midiData, validAudioData?.duration, true, exportStart, exportEnd);
                    // Flush GPU commands before reading VideoFrame from OffscreenCanvas on Safari/WebKit
                    renderer!.flushGpu();
                    throwIfAborted();

                    const timestamp = Math.round(i * 1_000_000 / fps);
                    const duration = Math.round(1_000_000 / fps);

                    const frame = new VideoFrame(outputCanvas!, { timestamp, duration });
                    try {
                        videoEncoder!.encode(frame, {
                            keyFrame: i === 0 || i % keyFrameIntervalFrames === 0,
                        });
                    } finally {
                        frame.close();
                    }

                    if (i % 30 === 0 || i === totalFrames - 1) {
                        reportProgress(0.05 + (i + 1) / totalFrames * 0.9);
                    }
                }
                throwIfAborted();
                await videoEncoder!.flush();
                await videoPacketWritePromise;
                throwIfAborted();
            } catch (err) {
                recordFatalError(err);
                throw err;
            }
        })();

        const results = await Promise.allSettled([videoPromise, audioPromise]);
        const rejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
        if (rejected) {
            recordFatalError(rejected.reason);
        }
        throwIfAborted();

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
    } finally {
        if (videoEncoder && videoEncoder.state !== 'closed') {
            try { videoEncoder.close(); } catch { /* ignore */ }
        }
        if (audioEncoder && audioEncoder.state !== 'closed') {
            try { audioEncoder.close(); } catch { /* ignore */ }
        }
        if (outputCanvas && handleContextLost) {
            outputCanvas.removeEventListener('webglcontextlost', handleContextLost);
        }
        renderer?.destroy();
        renderer = null;
        options.backgroundImageBitmap?.close();
    }
};
