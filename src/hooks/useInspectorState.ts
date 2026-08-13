import { useCallback, useState } from 'react';
import type { SettingsTab } from '../core/settings/settingsSchema';

export type InspectorSectionId =
  | 'style_appearance'
  | 'style_advanced'
  | 'style_background'
  | 'fx_post'
  | 'fx_camera'
  | 'fx_ambient'
  | 'project_sync'
  | 'project_screen'
  | 'project_storage';

export type ScrubPreview = {
  introDelay?: number;
  offsetTime?: number;
  perspectiveAmount?: number;
  noteRoundness?: number;
  backgroundImageOpacity?: number;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  bloomIntensity?: number;
  bloomRadius?: number;
};

export const useInspectorState = () => {
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>('style');
  const [sectionOpen, setSectionOpen] = useState<Record<InspectorSectionId, boolean>>({
    style_appearance: true,
    style_advanced: false,
    style_background: true,
    fx_post: true,
    fx_camera: true,
    fx_ambient: true,
    project_sync: true,
    project_screen: true,
    project_storage: false,
  });
  const [scrubPreview, setScrubPreview] = useState<ScrubPreview>({});

  const toggleSection = useCallback((id: InspectorSectionId) => {
    setSectionOpen(prev => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return {
    activeSettingsTab,
    setActiveSettingsTab,
    sectionOpen,
    setSectionOpen,
    scrubPreview,
    setScrubPreview,
    toggleSection,
  };
};
