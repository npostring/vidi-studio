import { useCallback, useRef } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { ScrubPreview } from './useInspectorState';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';

type Args = {
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  setScrubPreview: React.Dispatch<React.SetStateAction<ScrubPreview>>;
  optionsRef: React.MutableRefObject<PreviewRenderOptions>;
  rendererRef: React.MutableRefObject<VidiRendererType | null>;
};

export function usePreviewScrubOptions({
  options,
  setOptions,
  setScrubPreview,
  optionsRef,
  rendererRef,
}: Args) {
  const scrubPreviewRef = useRef<ScrubPreview>({});

  const previewScrubOption = useCallback((patch: ScrubPreview) => {
    const next = { ...scrubPreviewRef.current, ...patch };
    scrubPreviewRef.current = next;
    setScrubPreview(next);
    const previewOptions = { ...options, ...next } as PreviewRenderOptions;
    optionsRef.current = previewOptions;
    rendererRef.current?.updateOptions(previewOptions);
  }, [options, optionsRef, rendererRef, scrubPreviewRef, setScrubPreview]);

  const commitScrubOption = useCallback((patch: ScrubPreview) => {
    setOptions(prev => ({ ...prev, ...patch }));
    const next = { ...scrubPreviewRef.current };
    (Object.keys(patch) as (keyof ScrubPreview)[]).forEach(k => delete next[k]);
    scrubPreviewRef.current = next;
    setScrubPreview(next);
  }, [scrubPreviewRef, setOptions, setScrubPreview]);

  return { previewScrubOption, commitScrubOption };
}
