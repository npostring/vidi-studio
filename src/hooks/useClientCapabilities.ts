import { useEffect, useState } from 'react';
import { detectSupportsMp4Export } from '../app/midiBpmScale';
import { detectExportFormatSupport } from '../core/export/exportCapabilities';
import type { ExportFormat } from '../core/settings/settingsSchema';

export const useClientCapabilities = (
  exportFormat: ExportFormat,
  setExportFormat: React.Dispatch<React.SetStateAction<ExportFormat>>,
) => {
  const [isMobileClient, setIsMobileClient] = useState(false);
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
    const updateMobileState = () => setIsMobileClient(mobileMedia.matches);
    updateMobileState();
    if (typeof mobileMedia.addEventListener === 'function') {
      mobileMedia.addEventListener('change', updateMobileState);
      return () => mobileMedia.removeEventListener('change', updateMobileState);
    }
    mobileMedia.addListener(updateMobileState);
    return () => mobileMedia.removeListener(updateMobileState);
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
    supportsMp4Export,
    supportsWebmExport,
    effectiveExportFormat,
  };
};
