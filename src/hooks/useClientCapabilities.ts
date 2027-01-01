import { useEffect, useState } from 'react';
import { detectSupportsMp4Export } from '../app/midiBpmScale';
import { detectExportFormatSupport } from '../core/export/exportCapabilities';
import type { ExportFormat } from '../core/settings/settingsSchema';

export const useClientCapabilities = (
  exportFormat: ExportFormat,
  setExportFormat: React.Dispatch<React.SetStateAction<ExportFormat>>,
) => {
  const [isMobileClient, setIsMobileClient] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(() => (
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 900px)').matches : false
  ));
  const [supportsMp4Export, setSupportsMp4Export] = useState(detectSupportsMp4Export);
  const [supportsWebmExport, setSupportsWebmExport] = useState(true);

  useEffect(() => {
    let active = true;
    void detectExportFormatSupport().then(({ mp4, webm }) => {
      if (!active) return;
      if (mp4 || webm) {
        setSupportsMp4Export(mp4);
        setSupportsWebmExport(webm);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mobileMedia = window.matchMedia('(max-width: 900px), (pointer: coarse)');
    const compactMedia = window.matchMedia('(max-width: 900px)');
    const updateMobileState = () => setIsMobileClient(mobileMedia.matches);
    const updateCompactState = () => setIsCompactViewport(compactMedia.matches);
    updateMobileState();
    updateCompactState();
    if (typeof mobileMedia.addEventListener === 'function') {
      mobileMedia.addEventListener('change', updateMobileState);
      compactMedia.addEventListener('change', updateCompactState);
      return () => {
        mobileMedia.removeEventListener('change', updateMobileState);
        compactMedia.removeEventListener('change', updateCompactState);
      };
    }
    mobileMedia.addListener(updateMobileState);
    compactMedia.addListener(updateCompactState);
    return () => {
      mobileMedia.removeListener(updateMobileState);
      compactMedia.removeListener(updateCompactState);
    };
  }, []);

  useEffect(() => {
    if (!supportsMp4Export && supportsWebmExport && exportFormat !== 'webm') {
      setExportFormat('webm');
    } else if (!supportsWebmExport && supportsMp4Export && exportFormat !== 'mp4') {
      setExportFormat('mp4');
    }
  }, [exportFormat, setExportFormat, supportsMp4Export, supportsWebmExport]);

  const effectiveExportFormat: ExportFormat = !supportsMp4Export && supportsWebmExport
    ? 'webm'
    : !supportsWebmExport && supportsMp4Export
      ? 'mp4'
      : exportFormat;

  return {
    isMobileClient,
    isCompactViewport,
    supportsMp4Export,
    supportsWebmExport,
    effectiveExportFormat,
  };
};
