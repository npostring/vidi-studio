import * as PIXI from 'pixi.js';
import { detectChordAtTime, NO_CHORD_LABEL } from './chordDetection';
import { getElementAnimation } from './elementAnimation';
import {
  ensureGoogleFontStylesheet,
  getElementFontFamily,
  getElementFontName,
  isGoogleFontFamily,
} from './elementFonts';
import { getTitlePlacement } from './elementLayout';
import { buildNoteIndex, getActiveRange, type NoteWindowIndex } from './noteWindowIndex';
import { CHORD_COMPONENT_SCALE } from './renderMath';
import type { MidiRenderData, PreviewRenderOptions } from './renderOptions';

type ElementTextKey = 'title' | 'chord' | 'chord-components';
const CHORD_HOLD_SECONDS = 0.75;

export class ElementOverlayRenderer {
  public readonly layer = new PIXI.Container();
  private displayedTitleFontFamily: string;
  private displayedChordFontFamily: string;
  private fontLoadPromises = new Map<string, Promise<boolean>>();
  private elementTextPool = new Map<ElementTextKey, PIXI.Text>();
  private lastChordName: string | null = null;
  private lastChordDetectedTime: number | null = null;
  private lastChordSource: MidiRenderData | null = null;
  private lastChordTrackKey = '';
  private titleDisplayText = '';
  private destroyed = false;

  public constructor(options: PreviewRenderOptions) {
    this.displayedTitleFontFamily = options.titleFontFamily ?? 'Arial';
    this.displayedChordFontFamily = options.chordFontFamily ?? 'Arial';
  }

  public async preloadFonts(options: PreviewRenderOptions) {
    if (this.destroyed || typeof document === 'undefined') return;
    const titleEnabled = options.titleEnabled ?? Boolean(options.titleText?.trim());
    const chordEnabled = options.chordEnabled ?? (options.chordTrackIds?.length ?? 0) > 0;
    const [titleLoaded, chordLoaded] = await Promise.all([
      titleEnabled ? this.loadElementFont(options.titleFontFamily) : Promise.resolve(false),
      chordEnabled ? this.loadElementFont(options.chordFontFamily) : Promise.resolve(false),
    ]);
    if (this.destroyed) return;
    if (titleLoaded) this.displayedTitleFontFamily = options.titleFontFamily ?? 'Arial';
    if (chordLoaded) this.displayedChordFontFamily = options.chordFontFamily ?? 'Arial';
  }

  public handleOptionsUpdated(previousOptions: PreviewRenderOptions, nextOptions: PreviewRenderOptions) {
    if (this.destroyed) return;
    const nextTitleFont = nextOptions.titleFontFamily ?? 'Arial';
    const nextChordFont = nextOptions.chordFontFamily ?? 'Arial';
    const titleEnabled = nextOptions.titleEnabled ?? Boolean(nextOptions.titleText?.trim());
    const chordEnabled = nextOptions.chordEnabled ?? (nextOptions.chordTrackIds?.length ?? 0) > 0;
    const previousTitleEnabled = previousOptions.titleEnabled ?? Boolean(previousOptions.titleText?.trim());
    const previousChordEnabled = previousOptions.chordEnabled ?? (previousOptions.chordTrackIds?.length ?? 0) > 0;

    if (
      titleEnabled
      && (!previousTitleEnabled || getElementFontName(nextTitleFont) !== getElementFontName(this.displayedTitleFontFamily))
    ) {
      void this.loadElementFont(nextTitleFont).then(loaded => {
        if (this.destroyed) return;
        if (loaded && getElementFontName(nextOptions.titleFontFamily) === getElementFontName(nextTitleFont)) {
          this.displayedTitleFontFamily = nextTitleFont;
        }
      });
    }
    if (
      chordEnabled
      && (!previousChordEnabled || getElementFontName(nextChordFont) !== getElementFontName(this.displayedChordFontFamily))
    ) {
      void this.loadElementFont(nextChordFont).then(loaded => {
        if (this.destroyed) return;
        if (loaded && getElementFontName(nextOptions.chordFontFamily) === getElementFontName(nextChordFont)) {
          this.displayedChordFontFamily = nextChordFont;
        }
      });
    }
  }

  private loadElementFont(family?: string) {
    const name = getElementFontName(family);
    const existing = this.fontLoadPromises.get(name);
    if (existing) return existing;
    const load = (async () => {
      if (typeof document === 'undefined' || !document.fonts) return true;
      if (!isGoogleFontFamily(name)) return true;
      try {
        await ensureGoogleFontStylesheet([name]);
        const loadedFaces = await Promise.race([
          document.fonts.load(`600 32px "${name}"`, 'VIDI あAa'),
          new Promise<FontFace[]>(resolve => globalThis.setTimeout(() => resolve([]), 5000)),
        ]);
        return loadedFaces.length > 0 || document.fonts.check(`600 32px "${name}"`, 'VIDI あAa');
      } catch {
        return false;
      }
    })();
    const tracked = load.finally(() => this.fontLoadPromises.delete(name));
    this.fontLoadPromises.set(name, tracked);
    return tracked;
  }

  private getSprite(key: ElementTextKey) {
    const existing = this.elementTextPool.get(key);
    if (existing) return existing;
    const style = key === 'chord'
      ? { fontSize: 50, fill: 0x67e8f9 }
      : key === 'chord-components'
        ? { fontSize: 20, fill: 0x9ca3af }
        : { fontSize: 50, fill: 0xffffff };
    const sprite = new PIXI.Text({
      text: '',
      style: {
        ...style,
        fontFamily: getElementFontFamily(
          key === 'chord' || key === 'chord-components'
            ? this.displayedChordFontFamily
            : this.displayedTitleFontFamily,
        ),
        fontWeight: '600',
        letterSpacing: 0.4,
        align: 'center',
        dropShadow: {
          color: 0x000000,
          alpha: 0.52,
          blur: 4,
          distance: 2,
          angle: Math.PI / 2,
        },
      },
    });
    sprite.anchor.set(0.5, 0);
    sprite.visible = false;
    this.elementTextPool.set(key, sprite);
    this.layer.addChild(sprite);
    return sprite;
  }

  public render(
    options: PreviewRenderOptions,
    time: number,
    midiData: MidiRenderData | null | undefined,
    noteIndex: NoteWindowIndex<MidiRenderData['notes'][number]> | null,
    audioDuration?: number,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    const title = this.getSprite('title');
    const titleText = (options.titleText ?? '').split(/\r?\n/).slice(0, 2).join('\n');
    const titlePlacement = getTitlePlacement(options.titlePosition ?? 'bottom-center', width, height);
    const titleTime = time + (options.introDelay ?? 0) - (options.offsetTime ?? 0);
    const titleEndTime = transitionEndTime
      ?? (audioDuration !== undefined ? audioDuration + (options.introDelay ?? 0) : midiData?.duration);
    const titleEnabled = options.titleEnabled ?? false;
    const titleActive = titleEnabled && titleText.trim().length > 0;
    const titleAnimation = getElementAnimation(
      titleActive,
      titleTime,
      titleEndTime,
      options.titleEntrance,
      transitionStartTime,
    );
    this.titleDisplayText = titleActive ? titleText : '';
    if (title.text !== this.titleDisplayText) title.text = this.titleDisplayText;
    const titleFontSize = options.titleSize ?? 40;
    const titleFill = options.titleColor ?? 0xffffff;
    const titleFontFamily = getElementFontFamily(this.displayedTitleFontFamily);
    if (title.style.fontSize !== titleFontSize) title.style.fontSize = titleFontSize;
    if (title.style.fill !== titleFill) title.style.fill = titleFill;
    if (title.style.fontFamily !== titleFontFamily) title.style.fontFamily = titleFontFamily;
    title.anchor.set(titlePlacement.anchorX, titlePlacement.anchorY);
    title.position.set(titlePlacement.x, titlePlacement.y + titleAnimation.offsetY);
    title.scale.set(titleAnimation.scale);
    title.alpha = titleAnimation.opacity;
    title.visible = this.titleDisplayText.length > 0 && titleAnimation.opacity > 0.001;

    const chordTrackIds = new Set(options.chordTrackIds ?? []);
    const chordEnabled = options.chordEnabled ?? false;
    const chordTrackKey = [...chordTrackIds].sort((a, b) => a - b).join(',');
    if (this.lastChordSource !== midiData || this.lastChordTrackKey !== chordTrackKey) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }
    this.lastChordSource = midiData ?? null;
    this.lastChordTrackKey = chordTrackKey;

    const resolvedIndex = midiData
      ? (noteIndex ?? buildNoteIndex(midiData.notes))
      : null;
    const activeChordRange = resolvedIndex
      ? getActiveRange(resolvedIndex, time)
      : { start: 0, end: 0 };
    const detectedChord = chordEnabled && chordTrackIds.size > 0 && resolvedIndex
      ? detectChordAtTime(
          resolvedIndex.notes,
          time,
          track => chordTrackIds.has(track),
          activeChordRange.start,
          activeChordRange.end,
        )
      : null;

    if (this.lastChordDetectedTime !== null && time < this.lastChordDetectedTime) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }
    if (detectedChord) {
      this.lastChordName = detectedChord.name;
      this.lastChordDetectedTime = time;
    } else if (!chordEnabled || chordTrackIds.size === 0) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }

    const chordSprite = this.getSprite('chord');
    const chordComponentsSprite = this.getSprite('chord-components');
    const heldChord = this.lastChordName !== null
      && this.lastChordDetectedTime !== null
      && time - this.lastChordDetectedTime <= CHORD_HOLD_SECONDS
      ? this.lastChordName
      : null;
    const chord = chordEnabled
      ? detectedChord?.name ?? heldChord ?? (chordTrackIds.size > 0 ? NO_CHORD_LABEL : null)
      : null;
    const chordComponents = detectedChord?.components ?? '';
    const titlePosition = options.titlePosition ?? 'bottom-center';
    const chordPosition = options.chordPosition ?? 'top-center';
    const chordOffsetY = titleActive && titlePosition === chordPosition
      ? titlePosition.startsWith('bottom')
        ? -(options.titleSize ?? 40) - 12
        : (options.titleSize ?? 40) + 12
      : 0;
    const chordPlacement = getTitlePlacement(chordPosition, width, height, 32, chordOffsetY);
    const nextChordText = chord ?? '';
    const chordFontSize = options.chordSize ?? 40;
    const chordFill = options.chordColor ?? 0x67e8f9;
    const chordFontFamily = getElementFontFamily(this.displayedChordFontFamily);
    if (chordSprite.text !== nextChordText) chordSprite.text = nextChordText;
    if (chordSprite.style.fontSize !== chordFontSize) chordSprite.style.fontSize = chordFontSize;
    if (chordSprite.style.fill !== chordFill) chordSprite.style.fill = chordFill;
    if (chordSprite.style.fontFamily !== chordFontFamily) chordSprite.style.fontFamily = chordFontFamily;
    const componentSize = chordFontSize * CHORD_COMPONENT_SCALE;
    const chordCodeY = chordPosition.startsWith('bottom')
      ? chordPlacement.y - componentSize - 8
      : chordPlacement.y;
    const chordComponentsY = chordPosition.startsWith('bottom')
      ? chordPlacement.y
      : chordPlacement.y + chordFontSize + 8;
    chordSprite.anchor.set(chordPlacement.anchorX, chordPlacement.anchorY);
    chordSprite.position.set(chordPlacement.x, chordCodeY);
    chordSprite.alpha = 1;
    chordSprite.visible = chord !== null;

    if (chordComponentsSprite.text !== chordComponents) chordComponentsSprite.text = chordComponents;
    if (chordComponentsSprite.style.fontSize !== componentSize) chordComponentsSprite.style.fontSize = componentSize;
    if (chordComponentsSprite.style.fill !== chordFill) chordComponentsSprite.style.fill = chordFill;
    if (chordComponentsSprite.style.fontFamily !== chordFontFamily) chordComponentsSprite.style.fontFamily = chordFontFamily;
    chordComponentsSprite.anchor.set(chordPlacement.anchorX, chordPosition.startsWith('bottom') ? 1 : 0);
    chordComponentsSprite.position.set(chordPlacement.x, chordComponentsY);
    chordComponentsSprite.alpha = 0.78;
    chordComponentsSprite.visible = chordComponents.length > 0;
  }

  public destroy() {
    this.destroyed = true;
    this.elementTextPool.clear();
    this.fontLoadPromises.clear();
    if (!this.layer.destroyed) {
      this.layer.parent?.removeChild(this.layer);
      this.layer.destroy({ children: true, style: true });
    }
    this.lastChordName = null;
    this.lastChordDetectedTime = null;
    this.lastChordSource = null;
    this.lastChordTrackKey = '';
    this.titleDisplayText = '';
  }
}
