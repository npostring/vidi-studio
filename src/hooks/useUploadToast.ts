import { useCallback, useEffect, useRef, useState } from 'react';

export type UploadToastState = { message: string; key: number } | null;

export const useUploadToast = () => {
  const [uploadToast, setUploadToast] = useState<UploadToastState>(null);
  const uploadToastTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (uploadToastTimerRef.current !== null) {
      window.clearTimeout(uploadToastTimerRef.current);
      uploadToastTimerRef.current = null;
    }
  }, []);

  const showUploadToast = useCallback((message: string) => {
    if (uploadToastTimerRef.current) {
      window.clearTimeout(uploadToastTimerRef.current);
    }
    const key = Date.now();
    setUploadToast({ message, key });
    uploadToastTimerRef.current = window.setTimeout(() => {
      setUploadToast(prev => (prev?.key === key ? null : prev));
      uploadToastTimerRef.current = null;
    }, 1800);
  }, []);

  return {
    uploadToast,
    uploadToastTimerRef,
    showUploadToast,
  };
};
