import * as PIXI from 'pixi.js';
import { computeBackgroundPlacement } from './backgroundPlacement';
import type { PreviewRenderOptions } from './renderOptions';

export class BackgroundLayerController {
  private readonly contentLayer: PIXI.Container;
  private readonly backgroundGraphics: PIXI.Graphics;
  private bgSprite: PIXI.Sprite | null = null;
  private bgBitmap: ImageBitmap | null = null;

  public constructor(contentLayer: PIXI.Container) {
    this.contentLayer = contentLayer;
    this.backgroundGraphics = new PIXI.Graphics();
    this.contentLayer.addChildAt(this.backgroundGraphics, 0);
  }

  public render(options: PreviewRenderOptions, renderer: PIXI.Renderer) {
    const nextBitmap = options.backgroundImageBitmap ?? null;
    if (nextBitmap !== this.bgBitmap) {
      this.disposeSprite();
      this.bgBitmap = nextBitmap;
      if (this.bgBitmap && this.bgBitmap.width > 0 && this.bgBitmap.height > 0) {
        const texture = new PIXI.Texture({
          source: new PIXI.ImageSource({ resource: this.bgBitmap }),
        });
        this.bgSprite = new PIXI.Sprite(texture);
        this.bgSprite.anchor.set(0, 0);
        this.bgSprite.alpha = Math.max(0, Math.min(1, options.backgroundImageOpacity ?? 1));
        this.contentLayer.addChildAt(this.bgSprite, 1);
        this.fitSprite(options);
        renderer.background.color = 0x000000;
      } else {
        this.bgBitmap = null;
        renderer.background.color = options.backgroundColor;
      }
    }

    if (this.bgSprite) {
      this.fitSprite(options);
      this.bgSprite.alpha = Math.max(0, Math.min(1, options.backgroundImageOpacity ?? 1));
    }

    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    this.backgroundGraphics
      .clear()
      .rect(0, 0, width, height)
      .fill({ color: this.bgBitmap ? 0x000000 : options.backgroundColor });
  }

  private fitSprite(options: PreviewRenderOptions) {
    if (!this.bgSprite || !this.bgBitmap || this.bgBitmap.width <= 0 || this.bgBitmap.height <= 0) return;
    const placement = computeBackgroundPlacement({
      worldWidth: options.width,
      worldHeight: options.height,
      frameAspect: options.backgroundFrameAspect,
      sourceWidth: this.bgBitmap.width,
      sourceHeight: this.bgBitmap.height,
    });
    this.bgSprite.anchor.set(0, 0);
    this.bgSprite.position.set(placement.drawX, placement.drawY);
    this.bgSprite.setSize(placement.drawWidth, placement.drawHeight);
  }

  private disposeSprite() {
    if (!this.bgSprite) return;
    this.contentLayer.removeChild(this.bgSprite);
    const tex = this.bgSprite.texture;
    this.bgSprite.texture = PIXI.Texture.EMPTY;
    this.bgSprite.destroy();
    // Detach resource reference before destroying TextureSource GPU resources so the externally owned ImageBitmap is not closed
    if (tex && tex !== PIXI.Texture.EMPTY) {
      const source = tex.source as PIXI.TextureSource & { resource?: unknown };
      source.resource = null;
      tex.destroy(true);
    }
    this.bgSprite = null;
  }

  public destroy() {
    this.disposeSprite();
    this.bgBitmap = null;
  }
}
