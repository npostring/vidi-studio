import { useMemo } from 'react';
import { InputGate } from '../components/InputGate';
import { truncateFileName } from '../app/formatters';
import type { MidiData } from '../core/audio/MidiParser';

type Args = {
  audioFile: File | null;
  midiData: MidiData | null;
  midiFileName: string | null;
  audioDropActive: boolean;
  midiDropActive: boolean;
  title: string;
  subtitle: string;
  shouldHighlight: boolean;
  tip: (en: string, ja: string) => string;
  onGateDragOver: (e: React.DragEvent<HTMLLabelElement>) => void;
  setAudioDropActive: React.Dispatch<React.SetStateAction<boolean>>;
  onAudioDrop: (e: React.DragEvent<HTMLLabelElement>) => void;
  onAudioUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setMidiDropActive: React.Dispatch<React.SetStateAction<boolean>>;
  onMidiDrop: (e: React.DragEvent<HTMLLabelElement>) => void;
  onMidiUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

export function useInputGateNode({
  audioFile,
  midiData,
  midiFileName,
  audioDropActive,
  midiDropActive,
  title,
  subtitle,
  shouldHighlight,
  tip,
  onGateDragOver,
  setAudioDropActive,
  onAudioDrop,
  onAudioUpload,
  setMidiDropActive,
  onMidiDrop,
  onMidiUpload,
}: Args) {
  return useMemo(() => (
    <InputGate
      audioFile={audioFile}
      midiData={midiData}
      midiFileName={midiFileName}
      audioDropActive={audioDropActive}
      midiDropActive={midiDropActive}
      title={title}
      subtitle={subtitle}
      shouldHighlight={shouldHighlight}
      tip={tip}
      truncateFileName={truncateFileName}
      onGateDragOver={onGateDragOver}
      onAudioDragEnter={() => setAudioDropActive(true)}
      onAudioDragLeave={() => setAudioDropActive(false)}
      onAudioDrop={onAudioDrop}
      onAudioUpload={onAudioUpload}
      onMidiDragEnter={() => setMidiDropActive(true)}
      onMidiDragLeave={() => setMidiDropActive(false)}
      onMidiDrop={onMidiDrop}
      onMidiUpload={onMidiUpload}
    />
  ), [
    audioDropActive,
    audioFile,
    midiData,
    midiDropActive,
    midiFileName,
    onAudioDrop,
    onAudioUpload,
    onGateDragOver,
    onMidiDrop,
    onMidiUpload,
    setAudioDropActive,
    setMidiDropActive,
    shouldHighlight,
    subtitle,
    tip,
    title,
  ]);
}
