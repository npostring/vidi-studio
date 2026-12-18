import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, RefObject, SetStateAction } from 'react';
import { ASPECT_PRESETS } from '../app/presets';
import { PREVIEW_BASE_ASPECT, WORLD_HEIGHT, WORLD_WIDTH } from '../core/config/defaults';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import type { AspectPreset } from '../core/settings/settingsSchema';

type PreviewLayout = { canvasW: number; canvasH: number; safeW: number; safeH: number };
type Size = { width: number; height: number };

type UsePreviewLayoutArgs = {
  aspectPreset: AspectPreset;
  previewRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  rendererRef: MutableRefObject<VidiRendererType | null>;
  viewportSizeRef: MutableRefObject<{ width: number; height: number }>;
  previewLayoutRef: MutableRefObject<PreviewLayout | null>;
  setPreviewCanvasSize: Dispatch<SetStateAction<Size>>;
  setSafeAreaSize: Dispatch<SetStateAction<Size>>;
};

export const usePreviewLayout = ({
  aspectPreset,
  previewRef,
  canvasRef,
  rendererRef,
  viewportSizeRef,
  previewLayoutRef,
  setPreviewCanvasSize,
  setSafeAreaSize,
}: UsePreviewLayoutArgs) => {
  const computePreviewLayout = useCallback(() => {
    const host = previewRef.current;
    if (!host) return null;
    const rect = host.getBoundingClientRect();
    const maxW = Math.max(1, Math.round(rect.width));
    const maxH = Math.max(1, Math.round(rect.height));

    let w = maxW;
    let h = Math.round(w / PREVIEW_BASE_ASPECT);
    if (h > maxH) {
      h = maxH;
      w = Math.round(h * PREVIEW_BASE_ASPECT);
    }

    const preset = ASPECT_PRESETS[aspectPreset] ?? ASPECT_PRESETS['16:9'];
    const safeRatio = Number.isFinite(preset.ratio) && preset.ratio > 0 ? preset.ratio : PREVIEW_BASE_ASPECT;
    let safeW = w;
    let safeH = Math.round(safeW / safeRatio);
    if (safeH > h) {
      safeH = h;
      safeW = Math.round(safeH * safeRatio);
    }

    if (
      !Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(safeW) || !Number.isFinite(safeH)
      || w <= 0 || h <= 0 || safeW <= 0 || safeH <= 0
    ) {
      return {
        canvasW: Math.max(1, WORLD_WIDTH),
        canvasH: Math.max(1, WORLD_HEIGHT),
        safeW: Math.max(1, WORLD_WIDTH),
        safeH: Math.max(1, WORLD_HEIGHT),
      };
    }
    return { canvasW: w, canvasH: h, safeW, safeH };
  }, [aspectPreset, previewRef]);

  const applyPreviewViewport = useCallback(() => {
    const layout = computePreviewLayout();
    if (!layout) return;
    const { canvasW: w, canvasH: h, safeW, safeH } = layout;
    const prevLayout = previewLayoutRef.current;
    const layoutStable =
      Boolean(prevLayout)
      && Math.abs(prevLayout!.canvasW - w) < 2
      && Math.abs(prevLayout!.canvasH - h) < 2
      && Math.abs(prevLayout!.safeW - safeW) < 2
      && Math.abs(prevLayout!.safeH - safeH) < 2;
    // Ensure setViewportSize is applied right after renderer initialization even if previewLayoutRef settled before the async import finished
    const rendererNeedsViewportSync = Boolean(
      rendererRef.current
      && (Math.abs(viewportSizeRef.current.width - w) >= 1 || Math.abs(viewportSizeRef.current.height - h) >= 1),
    );
    if (layoutStable && !rendererNeedsViewportSync) return;
    previewLayoutRef.current = { canvasW: w, canvasH: h, safeW, safeH };

    if (!layoutStable) {
      setPreviewCanvasSize(prev => (
        Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2 ? prev : { width: w, height: h }
      ));
      setSafeAreaSize(prev => (
        Math.abs(prev.width - safeW) < 2 && Math.abs(prev.height - safeH) < 2 ? prev : { width: safeW, height: safeH }
      ));
    }

    if (canvasRef.current) {
      canvasRef.current.style.width = `${w}px`;
      canvasRef.current.style.height = `${h}px`;
      if (!rendererRef.current && (canvasRef.current.width !== w || canvasRef.current.height !== h)) {
        canvasRef.current.width = w;
        canvasRef.current.height = h;
      }
    }
    if (rendererRef.current && rendererNeedsViewportSync) {
      viewportSizeRef.current = { width: w, height: h };
      rendererRef.current.setViewportSize(w, h);
    }
  }, [canvasRef, computePreviewLayout, previewLayoutRef, rendererRef, setPreviewCanvasSize, setSafeAreaSize, viewportSizeRef]);

  return { applyPreviewViewport };
};
