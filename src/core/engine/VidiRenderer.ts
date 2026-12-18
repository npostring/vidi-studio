import * as PIXI from 'pixi.js';
import { AmbientParticleRenderer } from './ambientRenderer';
import { BackgroundLayerController } from './backgroundLayer';
import { ElementOverlayRenderer } from './elementOverlayRenderer';
import { NoteTrackDrawer } from './noteTrackDrawer';
import { PianoRollProjector } from './pianoRollProjector';
import { PostProcessPipeline } from './postProcessPipeline';
import type { MidiRenderData, PreviewRenderOptions } from './renderOptions';
import { RippleEffectRenderer } from './rippleEffectRenderer';

export type VidiRendererInitOptions = {
  preserveDrawingBuffer?: boolean;
  powerPreference?: 'high-performance' | 'low-power';
  /** Set to true when WebGL is strictly required (e.g. export Worker) and must not fall back to Canvas2D */
  requireWebGL?: boolean;
};

const isWebGLContextLikelySupported = (): boolean => {
  if (typeof WebGLRenderingContext === 'undefined' && typeof WebGL2RenderingContext === 'undefined') {
    return false;
  }
  if (typeof document !== 'undefined') {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      return Boolean(gl);
    } catch {
      return false;
    }
  }
  return true;
};

export class VidiRenderer {
  public renderer: PIXI.Renderer | null = null;
  public stage: PIXI.Container | null = null;
  private options: PreviewRenderOptions;
  private viewportWidth: number;
  private viewportHeight: number;
  private contentLayer: PIXI.Container | null = null;
  private postLayer: PIXI.Container | null = null;
  private container: PIXI.Container | null = null;
  private overlayLayer: PIXI.Container | null = null;
  private overlayGraphics: PIXI.Graphics | null = null;
  private backgroundController: BackgroundLayerController | null = null;
  private ambientRenderer: AmbientParticleRenderer | null = null;
  private postPipeline: PostProcessPipeline | null = null;
  private elementRenderer: ElementOverlayRenderer;
  private projector = new PianoRollProjector();
  private noteDrawer: NoteTrackDrawer | null = null;
  private rippleRenderer: RippleEffectRenderer | null = null;
  private initPromise: Promise<void> | null = null;
  private destroyed = false;

  public constructor(options: PreviewRenderOptions) {
    this.options = options;
    this.viewportWidth = options.width;
    this.viewportHeight = options.height;
    this.elementRenderer = new ElementOverlayRenderer(options);
  }

  private applyViewportTransform() {
    if (!this.renderer || !this.stage) return;
    const vw = Math.max(1, Math.round(this.viewportWidth));
    const vh = Math.max(1, Math.round(this.viewportHeight));
    this.renderer.resize(vw, vh);
    const logicalW = Math.max(1, this.options.width);
    const logicalH = Math.max(1, this.options.height);
    // Use the same 1:1 cover-crop and center alignment as preview safe-area to prevent aspect distortion in 4:3 / 1:1 / 9:16 exports
    const scale = Math.max(vw / logicalW, vh / logicalH);
    this.stage.pivot.set(logicalW / 2, logicalH / 2);
    this.stage.position.set(vw / 2, vh / 2);
    this.stage.scale.set(scale, scale);
  }

  public async init(
    canvas?: HTMLCanvasElement | OffscreenCanvas,
    initOptions?: VidiRendererInitOptions,
  ) {
    if (this.destroyed || this.renderer) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      await this.elementRenderer.preloadFonts(this.options);
      if (this.destroyed) return;

      const baseInitConfig = {
        canvas: canvas as PIXI.ICanvas | undefined,
        width: Math.max(1, Math.round(this.viewportWidth)),
        height: Math.max(1, Math.round(this.viewportHeight)),
        background: this.options.backgroundColor,
        resolution: 1,
        antialias: true,
        hello: false,
        preserveDrawingBuffer: initOptions?.preserveDrawingBuffer ?? false,
        ...(initOptions?.powerPreference ? { powerPreference: initOptions.powerPreference } : {}),
      };

      const requireWebGL = initOptions?.requireWebGL ?? false;
      let createdRenderer: PIXI.Renderer | null = null;

      if (requireWebGL || isWebGLContextLikelySupported()) {
        const webglRenderer = new PIXI.WebGLRenderer();
        try {
          // PixiJS v8 preferWebGLVersion: 2 automatically falls back to WebGL1 on devices without WebGL2 support
          await webglRenderer.init({ ...baseInitConfig, preferWebGLVersion: 2 });
          createdRenderer = webglRenderer;
        } catch (webglError) {
          // Destroy with removeView: false (default) so the React-managed <canvas> is not removed from the DOM
          try { webglRenderer.destroy(); } catch { /* ignore */ }
          if (requireWebGL || this.destroyed) {
            throw webglError;
          }
        }
      }

      if (!createdRenderer) {
        if (requireWebGL) {
          throw new Error('WebGL is unavailable in this browser');
        }
        // Safely fall back to CanvasRenderer when hardware acceleration is disabled or in headless CI environments
        const canvasRenderer = new PIXI.CanvasRenderer();
        await canvasRenderer.init(baseInitConfig);
        createdRenderer = canvasRenderer;
      }

      if (this.destroyed) {
        try { createdRenderer.destroy(); } catch { /* ignore */ }
        return;
      }

      this.renderer = createdRenderer;
      this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;
      const isWebGL = this.renderer.type === PIXI.RendererType.WEBGL;

      this.stage = new PIXI.Container();
      this.contentLayer = new PIXI.Container();
      this.postLayer = new PIXI.Container();
      this.container = new PIXI.Container();
      this.overlayLayer = new PIXI.Container();
      this.overlayGraphics = new PIXI.Graphics();

      this.backgroundController = new BackgroundLayerController(this.contentLayer);
      this.ambientRenderer = new AmbientParticleRenderer();
      this.noteDrawer = new NoteTrackDrawer();
      this.rippleRenderer = new RippleEffectRenderer();
      this.postPipeline = new PostProcessPipeline(this.postLayer, this.options, isWebGL);

      this.stage.addChild(this.contentLayer);
      this.stage.addChild(this.elementRenderer.layer);
      this.contentLayer.addChild(this.postLayer);
      this.postLayer.addChild(this.container);
      this.container.addChild(this.ambientRenderer.graphics);
      this.container.addChild(this.noteDrawer.notesLayer);
      this.container.addChild(this.noteDrawer.markerEmojiLayer);
      this.overlayLayer.addChild(this.overlayGraphics);
      this.overlayLayer.addChild(this.rippleRenderer.graphics);
      this.postLayer.addChild(this.overlayLayer);
      this.contentLayer.addChild(this.postPipeline.bloomSprite);
      this.contentLayer.addChild(this.postPipeline.bloomSpriteSecondary);
      this.stage.addChild(this.postPipeline.screenFadeGraphics);

      this.applyViewportTransform();
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  public flushGpu() {
    if (this.renderer?.type === PIXI.RendererType.WEBGL) {
      (this.renderer as PIXI.WebGLRenderer).gl?.flush();
    }
  }

  public setViewportSize(width: number, height: number) {
    const nextWidth = Math.max(1, width);
    const nextHeight = Math.max(1, height);
    if (this.viewportWidth === nextWidth && this.viewportHeight === nextHeight) return;
    this.viewportWidth = nextWidth;
    this.viewportHeight = nextHeight;
    this.applyViewportTransform();
  }

  public updateOptions(newOptions: Partial<PreviewRenderOptions>) {
    const previousOptions = this.options;
    this.options = { ...this.options, ...newOptions };
    this.elementRenderer.handleOptionsUpdated(previousOptions, this.options);

    if (this.renderer && (newOptions.backgroundColor !== undefined || newOptions.backgroundImageBitmap !== undefined)) {
      this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;
    }
    if (this.renderer && (newOptions.width !== undefined || newOptions.height !== undefined)) {
      this.applyViewportTransform();
    }
  }

  public renderFrame(
    time: number,
    midiData?: MidiRenderData | null,
    audioDuration?: number,
    isPlaying = true,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    if (!this.renderer || !this.stage || !this.container || !this.overlayGraphics || !this.backgroundController || !this.ambientRenderer || !this.postPipeline || !this.noteDrawer || !this.rippleRenderer) {
      return;
    }

    const safeTime = Number.isFinite(time) ? time : 0;
    this.renderer.background.clearBeforeRender = true;
    this.backgroundController.render(this.options, this.renderer);
    this.postPipeline.updateCameraTransform(this.options, safeTime);
    this.ambientRenderer.render(this.options, safeTime, isPlaying);

    this.overlayGraphics.clear();
    this.noteDrawer.clearFrame(midiData);

    // Keep rendering the playhead line and residual ripples consistently even when no MIDI or an empty MIDI is loaded
    if (this.options.showPlayheadLine) {
      const width = Math.max(1, this.options.width);
      const height = Math.max(1, this.options.height);
      const reactionRatio = Number.isFinite(this.options.noteReactionPosition)
        ? Math.max(0, Math.min(1, this.options.noteReactionPosition ?? 0.5))
        : 0.5;
      this.overlayGraphics.beginPath();
      this.overlayGraphics.rect(width * reactionRatio - 1, 0, 2, height);
      this.overlayGraphics.fill({ color: this.options.playheadColor ?? 0xffffff, alpha: 0.32 });
    }

    const { prevTime, allowTrigger, rewound } = this.rippleRenderer.beginFrame(safeTime);
    if (rewound) {
      this.projector.clearModulationState();
      this.postPipeline.resetCamera(safeTime);
    }

    const noteIndex = this.projector.ensureNoteIndex(midiData);
    if (midiData && midiData.notes.length > 0) {
      const projection = this.projector.project(
        this.options,
        safeTime,
        midiData,
        this.rippleRenderer,
        prevTime,
        allowTrigger,
        (track, seed) => this.postPipeline?.triggerCameraReaction(this.options, track, seed),
      );
      this.noteDrawer.draw(this.options, safeTime, projection);
    }
    this.rippleRenderer.render(safeTime);
    this.elementRenderer.render(this.options, safeTime, midiData, noteIndex, audioDuration, transitionStartTime, transitionEndTime);
    this.postPipeline.updateFiltersAndBloom(this.options, this.renderer, this.container);
    this.postPipeline.renderScreenFade(this.options, safeTime, audioDuration, transitionStartTime, transitionEndTime);
    this.renderer.render(this.stage);
  }

  public destroy() {
    this.destroyed = true;
    this.backgroundController?.destroy();
    this.backgroundController = null;
    this.postPipeline?.destroy();
    this.postPipeline = null;
    this.ambientRenderer?.destroy();
    this.ambientRenderer = null;
    this.elementRenderer.destroy();
    this.projector.destroy();
    this.noteDrawer?.destroy();
    this.noteDrawer = null;
    this.rippleRenderer?.destroy();
    this.rippleRenderer = null;

    if (this.stage) {
      // Ensure GraphicsContext and TextStyle resources are released
      this.stage.destroy({ children: true, context: true, style: true });
      this.stage = null;
    }
    if (this.renderer) {
      // Destroy with removeView: false (default) to avoid removing the React-managed <canvas> or clearing global pools
      this.renderer.destroy();
      this.renderer = null;
    }
    this.contentLayer = null;
    this.postLayer = null;
    this.container = null;
    this.overlayLayer = null;
    this.overlayGraphics = null;
  }
}
