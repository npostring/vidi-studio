import { useEffect, useRef } from 'react';
import { DEV_AUDIO_FILE, DEV_MIDI_FILE, DEV_MODE_ENABLED } from '../app/devMode';

type UseDevMediaAutoLoadArgs = {
  processMidiFile: (file: File) => Promise<boolean>;
  processAudioFile: (file: File) => Promise<void>;
  reportError: (context: string, error: unknown) => void;
};

export const useDevMediaAutoLoad = ({
  processMidiFile,
  processAudioFile,
  reportError,
}: UseDevMediaAutoLoadArgs) => {
  const defaultMediaLoadedRef = useRef(false);

  useEffect(() => {
    if (!import.meta.env.DEV || !DEV_MODE_ENABLED || defaultMediaLoadedRef.current) return;
    defaultMediaLoadedRef.current = true;

    const loadDevAsset = async (fileName: string, type: string) => {
      const encodedPath = fileName
        .split('/')
        .map(segment => encodeURIComponent(segment))
        .join('/');
      const response = await fetch(`${import.meta.env.BASE_URL}${encodedPath}`);
      if (!response.ok) {
        throw new Error(`Failed to load development asset: ${fileName} (${response.status})`);
      }
      const blob = await response.blob();
      return new File([blob], fileName.split('/').pop() || fileName, { type });
    };

    const loadDefaultMedia = async () => {
      const midiFile = await loadDevAsset(DEV_MIDI_FILE, 'audio/midi');
      const audioFile = await loadDevAsset(DEV_AUDIO_FILE, 'audio/mpeg');
      await processMidiFile(midiFile);
      await processAudioFile(audioFile);
    };

    void loadDefaultMedia().catch(error => reportError('Development media load', error));
  }, [processAudioFile, processMidiFile, reportError]);
};
