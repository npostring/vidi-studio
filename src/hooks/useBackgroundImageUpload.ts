import { useCallback, useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { getMaxBackgroundTextureSize, resizeBitmapForPreview } from '../app/backgroundImageUtils';

type UseBackgroundImageUploadArgs = {
  backgroundImageFileRef: MutableRefObject<File | null>;
  backgroundImageBitmap: ImageBitmap | null;
  isMountedRef: MutableRefObject<boolean>;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
  setBgPickerOpen: (open: boolean) => void;
  setBgPickerAdvancedOpen: (open: boolean) => void;
  text: {
    statusBgLoaded: (name: string) => string;
    statusBgLoadFailed: string;
  };
};

export const useBackgroundImageUpload = ({
  backgroundImageFileRef,
  backgroundImageBitmap,
  isMountedRef,
  setOptions,
  setStatusMessage,
  reportError,
  setBgPickerOpen,
  setBgPickerAdvancedOpen,
  text,
}: UseBackgroundImageUploadArgs) => {
  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (!file.type.startsWith('image/')) {
        throw new Error(`Unsupported image MIME type: ${file.type || '(empty)'}`);
      }
      const decodedBitmap = await createImageBitmap(file);
      const bitmap = await resizeBitmapForPreview(decodedBitmap, getMaxBackgroundTextureSize());
      if (!isMountedRef.current) {
        bitmap.close();
        return;
      }
      backgroundImageFileRef.current = file;
      setOptions(prev => ({ ...prev, backgroundImageBitmap: bitmap }));
      setStatusMessage(text.statusBgLoaded(file.name));
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error('BG load failed:', err);
      setStatusMessage(text.statusBgLoadFailed);
      reportError('Background image load', err);
    } finally {
      e.target.value = '';
    }
  }, [backgroundImageFileRef, isMountedRef, reportError, setOptions, setStatusMessage, text]);

  const clearBackgroundImage = useCallback(() => {
    backgroundImageFileRef.current = null;
    setOptions(prev => ({ ...prev, backgroundImageBitmap: null }));
    setBgPickerOpen(false);
    setBgPickerAdvancedOpen(false);
  }, [backgroundImageFileRef, setBgPickerAdvancedOpen, setBgPickerOpen, setOptions]);

  useEffect(() => () => backgroundImageBitmap?.close(), [backgroundImageBitmap]);

  return { handleImageUpload, clearBackgroundImage };
};
