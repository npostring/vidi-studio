import { useCallback } from 'react';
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
  const previewScrubOption = useCallback((patch: ScrubPreview) => {
    setScrubPreview(prev => {
      const next = { ...prev, ...patch };
      const previewOptions = { ...options, ...next } as PreviewRenderOptions;
      optionsRef.current = previewOptions;
      rendererRef.current?.updateOptions(previewOptions);
      return next;
    });
  }, [options, optionsRef, rendererRef, setScrubPreview]);

  const commitScrubOption = useCallback((patch: ScrubPreview) => {
    setOptions(prev => ({ ...prev, ...patch }));
    setScrubPreview(prev => {
      const next = { ...prev };
      (Object.keys(patch) as (keyof ScrubPreview)[]).forEach(k => delete next[k]);
      return next;
    });
  }, [setOptions, setScrubPreview]);

  return { previewScrubOption, commitScrubOption };
}
