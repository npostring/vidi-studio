import { useMemo, type ComponentProps } from 'react';
import type { FloatingOverlays } from '../components/FloatingOverlays';

export type UseOverlayPropsArgs = {
  colorPickerTrack: number | null;
  colorPickerPos: { x: number; y: number } | null;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  setTrackColor: (trackId: number, color: number) => void;
  setColorPickerTrack: (value: number | null) => void;
  setColorPickerPos: (value: { x: number; y: number } | null) => void;
  trackColorAdvancedOpen: boolean;
  setTrackColorAdvancedOpen: (value: boolean | ((prev: boolean) => boolean)) => void;
  getResolvedTrackSetting: (trackId: number, fallbackVisualIndex?: number) => { color: number };
  markerEmojiPickerOpen: boolean;
  markerEmojiPickerPos: { x: number; y: number } | null;
  markerEmojiPickerRef: React.RefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  selectEmojiMarker: (emoji: string) => void;
  statusMessage: string;
  uiLang: 'ja' | 'en';
  text: {
    infoTermsTitle: string;
    infoTermsBody: string;
    infoPrivacyTitle: string;
    infoPrivacyBody: string;
    infoChangelogTitle: string;
  };
  infoTermsModalOpen: boolean;
  setInfoTermsModalOpen: (value: boolean) => void;
  privacyPolicyModalOpen: boolean;
  setPrivacyPolicyModalOpen: (value: boolean) => void;
  changelogModalOpen: boolean;
  setChangelogModalOpen: (value: boolean) => void;
  errorDialogOpen: boolean;
  setErrorDialogOpen: (value: boolean) => void;
  errorDialogTitle: string;
  errorDialogMessage: string | null;
  errorDialogDetails: string | null;
  errorDialogDetailsLabel: string;
  errorDialogCloseLabel: string;
};

export const useOverlayProps = (args: UseOverlayPropsArgs): ComponentProps<typeof FloatingOverlays> =>
  useMemo<ComponentProps<typeof FloatingOverlays>>(() => ({
    colorPickerTrack: args.colorPickerTrack,
    colorPickerPos: args.colorPickerPos,
    colorPickerPalette: args.colorPickerPalette,
    customColorSlots: args.customColorSlots,
    saveCustomColor: args.saveCustomColor,
    setTrackColor: args.setTrackColor,
    setColorPickerTrack: args.setColorPickerTrack,
    setColorPickerPos: args.setColorPickerPos,
    trackColorAdvancedOpen: args.trackColorAdvancedOpen,
    setTrackColorAdvancedOpen: args.setTrackColorAdvancedOpen,
    getResolvedTrackSetting: args.getResolvedTrackSetting,
    markerEmojiPickerOpen: args.markerEmojiPickerOpen,
    markerEmojiPickerPos: args.markerEmojiPickerPos,
    markerEmojiPickerRef: args.markerEmojiPickerRef,
    tip: args.tip,
    onSelectEmoji: args.selectEmojiMarker,
    statusMessage: args.statusMessage,
    infoTermsModalOpen: args.infoTermsModalOpen,
    setInfoTermsModalOpen: args.setInfoTermsModalOpen,
    infoTermsTitle: args.text.infoTermsTitle,
    infoTermsBody: args.text.infoTermsBody,
    privacyPolicyModalOpen: args.privacyPolicyModalOpen,
    setPrivacyPolicyModalOpen: args.setPrivacyPolicyModalOpen,
    privacyPolicyTitle: args.text.infoPrivacyTitle,
    privacyPolicyBody: args.text.infoPrivacyBody,
    uiLang: args.uiLang,
    changelogModalOpen: args.changelogModalOpen,
    setChangelogModalOpen: args.setChangelogModalOpen,
    changelogTitle: args.text.infoChangelogTitle,
    errorDialogOpen: args.errorDialogOpen,
    setErrorDialogOpen: args.setErrorDialogOpen,
    errorDialogTitle: args.errorDialogTitle,
    errorDialogMessage: args.errorDialogMessage,
    errorDialogDetails: args.errorDialogDetails,
    errorDialogDetailsLabel: args.errorDialogDetailsLabel,
    errorDialogCloseLabel: args.errorDialogCloseLabel,
  }), [
    args.changelogModalOpen, args.colorPickerPalette, args.colorPickerPos, args.colorPickerTrack,
    args.customColorSlots, args.errorDialogCloseLabel, args.errorDialogDetails,
    args.errorDialogDetailsLabel, args.errorDialogMessage, args.errorDialogOpen,
    args.errorDialogTitle, args.getResolvedTrackSetting, args.infoTermsModalOpen,
    args.markerEmojiPickerOpen, args.markerEmojiPickerPos, args.markerEmojiPickerRef,
    args.privacyPolicyModalOpen, args.saveCustomColor, args.selectEmojiMarker,
    args.setChangelogModalOpen, args.setColorPickerPos, args.setColorPickerTrack,
    args.setErrorDialogOpen, args.setInfoTermsModalOpen, args.setPrivacyPolicyModalOpen,
    args.setTrackColor, args.setTrackColorAdvancedOpen, args.statusMessage, args.text,
    args.tip, args.trackColorAdvancedOpen, args.uiLang,
  ]);
