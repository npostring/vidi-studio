import { useCallback } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ExportFps, ShortEdgeResolution } from '../core/settings/settingsSchema';
import { getExportSize } from '../app/presets';

type Args = {
  aspectPreset: AspectPreset;
  shortEdgeResolution: ShortEdgeResolution;
  exportBitrateMbps: number;
  exportFps: ExportFps;
  gpuAcceleration: boolean;
  optionsRef: React.MutableRefObject<PreviewRenderOptions>;
};

export function useBuildExportOptions({
  aspectPreset,
  shortEdgeResolution,
  exportBitrateMbps,
  exportFps,
  gpuAcceleration,
  optionsRef,
}: Args) {
  const buildExportOptions = useCallback((backgroundImageBitmap: ImageBitmap | null) => {
    const exportSize = getExportSize(aspectPreset, shortEdgeResolution);
    const internalShortEdge: ShortEdgeResolution = exportBitrateMbps <= 8 ? 720 : 1080;
    const internalSize = getExportSize(aspectPreset, internalShortEdge);
    return {
      ...optionsRef.current,
      width: internalSize.width,
      height: internalSize.height,
      fps: exportFps,
      exportBitrateMbps,
      backgroundImageBitmap,
      exportWidth: exportSize.width,
      exportHeight: exportSize.height,
      gpuAcceleration,
    };
  }, [aspectPreset, shortEdgeResolution, exportBitrateMbps, exportFps, gpuAcceleration, optionsRef]);

  return { buildExportOptions };
}
