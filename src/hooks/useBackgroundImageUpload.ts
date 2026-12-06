import { useCallback, useEffect, useRef } from 'react';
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
  const uploadGenerationRef = useRef(0);
  const ownedBitmapRef = useRef<ImageBitmap | null>(backgroundImageBitmap);

  const replaceOwnedBitmap = useCallback((nextBitmap: ImageBitmap | null) => {
    const prev = ownedBitmapRef.current;
    ownedBitmapRef.current = nextBitmap;
    if (prev && prev !== nextBitmap) {
      // Defer closing the previous Bitmap to the next frame so rAF cannot read a closed reference before React updates VidiRenderer
      window.requestAnimationFrame(() => {
        try { prev.close(); } catch { /* ignore */ }
      });
    }
  }, []);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const generation = ++uploadGenerationRef.current;
    try {
      const isSupportedImage = file.type.startsWith('image/')
        || (!file.type && /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name));
      if (!isSupportedImage) {
        throw new Error(`Unsupported image MIME type: ${file.type || '(empty)'}`);
      }
      const decodedBitmap = await createImageBitmap(file);
      if (!isMountedRef.current || uploadGenerationRef.current !== generation) {
        decodedBitmap.close();
        return;
      }
      const bitmap = await resizeBitmapForPreview(decodedBitmap, getMaxBackgroundTextureSize());
      if (!isMountedRef.current || uploadGenerationRef.current !== generation) {
        bitmap.close();
        return;
      }
      backgroundImageFileRef.current = file;
      replaceOwnedBitmap(bitmap);
      setOptions(prev => ({ ...prev, backgroundImageBitmap: bitmap }));
      setStatusMessage(text.statusBgLoaded(file.name));
    } catch (err) {
      if (!isMountedRef.current || uploadGenerationRef.current !== generation) return;
      console.error('BG load failed:', err);
      setStatusMessage(text.statusBgLoadFailed);
      reportError('Background image load', err);
    }
  }, [backgroundImageFileRef, isMountedRef, replaceOwnedBitmap, reportError, setOptions, setStatusMessage, text]);

  const clearBackgroundImage = useCallback(() => {
    uploadGenerationRef.current += 1;
    backgroundImageFileRef.current = null;
    replaceOwnedBitmap(null);
    setOptions(prev => ({ ...prev, backgroundImageBitmap: null }));
    setBgPickerOpen(false);
    setBgPickerAdvancedOpen(false);
  }, [backgroundImageFileRef, replaceOwnedBitmap, setBgPickerAdvancedOpen, setBgPickerOpen, setOptions]);

  useEffect(() => () => {
    ownedBitmapRef.current?.close();
    ownedBitmapRef.current = null;
  }, []);

  return { handleImageUpload, clearBackgroundImage };
};
