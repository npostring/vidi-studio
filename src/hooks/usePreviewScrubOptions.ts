import { useCallback, useEffect, useRef } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import type { ScrubPreview } from './useInspectorState';

type Args = {
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  setScrubPreview: React.Dispatch<React.SetStateAction<ScrubPreview>>;
  optionsRef: React.MutableRefObject<PreviewRenderOptions>;
  introDelayRef?: React.MutableRefObject<number>;
  rendererRef: React.MutableRefObject<VidiRendererType | null>;
};

export function usePreviewScrubOptions({
  setOptions,
  setScrubPreview,
  optionsRef,
  introDelayRef,
  rendererRef,
}: Args) {
  const scrubPreviewRef = useRef<ScrubPreview>({});

  useEffect(() => () => {
    scrubPreviewRef.current = {};
  }, []);

  const previewScrubOption = useCallback((patch: ScrubPreview) => {
    const next = { ...scrubPreviewRef.current, ...patch };
    scrubPreviewRef.current = next;
    setScrubPreview(next);
    // Merge against the latest optionsRef.current rather than a stale render-time options closure
    const previewOptions = { ...optionsRef.current, ...next } as PreviewRenderOptions;
    optionsRef.current = previewOptions;
    if (typeof next.introDelay === 'number' && Number.isFinite(next.introDelay) && introDelayRef) {
      introDelayRef.current = next.introDelay;
    }
    rendererRef.current?.updateOptions(previewOptions);
  }, [introDelayRef, optionsRef, rendererRef, setScrubPreview]);

  const commitScrubOption = useCallback((patch: ScrubPreview) => {
    setOptions(prev => ({ ...prev, ...patch }));
    if (typeof patch.introDelay === 'number' && Number.isFinite(patch.introDelay) && introDelayRef) {
      introDelayRef.current = patch.introDelay;
    }
    const next = { ...scrubPreviewRef.current };
    (Object.keys(patch) as (keyof ScrubPreview)[]).forEach(k => delete next[k]);
    scrubPreviewRef.current = next;
    setScrubPreview(next);
  }, [introDelayRef, setOptions, setScrubPreview]);

  return { previewScrubOption, commitScrubOption };
}
