import { useCallback } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ExportFps, ShortEdgeResolution } from '../core/settings/settingsSchema';
import { getExportSize } from '../app/presets';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../core/config/defaults';

type Args = {
  aspectPreset: AspectPreset;
  shortEdgeResolution: ShortEdgeResolution;
  exportBitrateMbps: number;
  exportFps: ExportFps;
  usePreviewRendererForExport: boolean;
  optionsRef: React.MutableRefObject<PreviewRenderOptions>;
};

export function useBuildExportOptions({
  aspectPreset,
  shortEdgeResolution,
  exportBitrateMbps,
  exportFps,
  usePreviewRendererForExport,
  optionsRef,
}: Args) {
  const buildExportOptions = useCallback((backgroundImageBitmap: ImageBitmap | null) => {
    const exportSize = getExportSize(aspectPreset, shortEdgeResolution);
    return {
      ...optionsRef.current,
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      fps: exportFps,
      exportBitrateMbps,
      usePreviewRendererForExport,
      backgroundImageBitmap,
      exportWidth: exportSize.width,
      exportHeight: exportSize.height,
    };
  }, [aspectPreset, shortEdgeResolution, exportBitrateMbps, exportFps, usePreviewRendererForExport, optionsRef]);

  return { buildExportOptions };
}
