import { getInterpolated, getTrackAutomation, type AutomationEvent } from './shared-logic';
import type { MidiRenderData } from './renderOptions';

export const NOTE_RELEASE_TIME = 0.34;

export class NoteModulationState {
  private cc1ScaleCache = new WeakMap<AutomationEvent[], number>();
  private releasedModulationByNote = new Map<string, { value: number; expiresAt: number }>();
  private lastActiveModulationByNote = new Map<string, { value: number; expiresAt: number }>();

  public clear() {
    this.releasedModulationByNote.clear();
    this.lastActiveModulationByNote.clear();
  }

  public pruneExpired(time: number) {
    if (this.releasedModulationByNote.size > 0) {
      for (const [id, entry] of this.releasedModulationByNote.entries()) {
        if (time > entry.expiresAt) this.releasedModulationByNote.delete(id);
      }
    }
    if (this.lastActiveModulationByNote.size > 0) {
      for (const [id, entry] of this.lastActiveModulationByNote.entries()) {
        if (time > entry.expiresAt) this.lastActiveModulationByNote.delete(id);
      }
    }
  }

  private resolveCc1Divisor(events: AutomationEvent[] | undefined): number {
    if (!events || events.length === 0) return 1;
    const cached = this.cc1ScaleCache.get(events);
    if (cached !== undefined) return cached;
    // Determine once per track whether CC values use 0..127 or normalized 0..1 scale to avoid a discontinuous jump at threshold 1
    const isMidi7Bit = events.some(e => Number.isFinite(e.value) && e.value > 1.0001);
    const divisor = isMidi7Bit ? 127 : 1;
    this.cc1ScaleCache.set(events, divisor);
    return divisor;
  }

  public computeOffset(params: {
    midiData: MidiRenderData;
    track: number;
    modulationKey: string;
    automationTime: number;
    noteEndTime: number;
    dt: number;
    noteDuration: number;
    isActive: boolean;
    isJustReleased: boolean;
    wavePhase: number;
    vibratoDepth: number;
    pitchBendDepth: number;
    semitone: number;
  }): number {
    const {
      midiData,
      track,
      modulationKey,
      automationTime,
      noteEndTime,
      dt,
      noteDuration,
      isActive,
      isJustReleased,
      wavePhase,
      vibratoDepth,
      pitchBendDepth,
      semitone,
    } = params;

    if (isActive) {
      const cc1Events = getTrackAutomation(midiData.cc1, track);
      const rawVibratoNow = getInterpolated(cc1Events, automationTime);
      const vibratoNow = Math.max(0, Math.min(1, rawVibratoNow / this.resolveCc1Divisor(cc1Events)));
      const waveBaseNow = wavePhase * vibratoNow * vibratoDepth * (1.5 + semitone * 0.12);
      const pitchBendNow = getInterpolated(getTrackAutomation(midiData.pitchBend, track), automationTime);
      const pbBaseNow = -pitchBendNow * 2 * semitone * pitchBendDepth;
      const offset = waveBaseNow + pbBaseNow;

      this.releasedModulationByNote.delete(modulationKey);
      this.lastActiveModulationByNote.set(modulationKey, {
        value: offset,
        expiresAt: noteEndTime + NOTE_RELEASE_TIME + 0.5,
      });
      return offset;
    }

    if (isJustReleased) {
      if (!this.releasedModulationByNote.has(modulationKey)) {
        const seedValue = this.lastActiveModulationByNote.get(modulationKey)?.value ?? 0;
        this.releasedModulationByNote.set(modulationKey, {
          value: seedValue,
          expiresAt: noteEndTime + NOTE_RELEASE_TIME + 0.5,
        });
      }
      const releaseProgress = Math.max(0, Math.min(1, (dt - noteDuration) / NOTE_RELEASE_TIME));
      const releaseFade = 1 - Math.pow(releaseProgress, 1.5);
      const released = this.releasedModulationByNote.get(modulationKey);
      return (released?.value ?? 0) * releaseFade;
    }

    this.releasedModulationByNote.delete(modulationKey);
    this.lastActiveModulationByNote.delete(modulationKey);
    return 0;
  }
}
