import type { ChangeEvent, DragEvent } from 'react';
import type { MidiData } from '../core/audio/MidiParser';

type InputGateProps = {
  audioFile: File | null;
  midiData: MidiData | null;
  midiFileName: string | null;
  audioDropActive: boolean;
  midiDropActive: boolean;
  title: string;
  subtitle: string;
  shouldHighlight: boolean;
  tip: (en: string, ja: string) => string;
  truncateFileName: (name: string, max?: number) => string;
  onGateDragOver: (e: DragEvent<HTMLLabelElement>) => void;
  onAudioDragEnter: () => void;
  onAudioDragLeave: () => void;
  onAudioDrop: (e: DragEvent<HTMLLabelElement>) => void;
  onAudioUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onMidiDragEnter: () => void;
  onMidiDragLeave: () => void;
  onMidiDrop: (e: DragEvent<HTMLLabelElement>) => void;
  onMidiUpload: (e: ChangeEvent<HTMLInputElement>) => void;
};

export function InputGate({
  audioFile,
  midiData,
  midiFileName,
  audioDropActive,
  midiDropActive,
  title,
  subtitle,
  shouldHighlight,
  tip,
  truncateFileName,
  onGateDragOver,
  onAudioDragEnter,
  onAudioDragLeave,
  onAudioDrop,
  onAudioUpload,
  onMidiDragEnter,
  onMidiDragLeave,
  onMidiDrop,
  onMidiUpload,
}: InputGateProps) {
  return (
    <div className={`input-gate${shouldHighlight ? ' input-gate--highlight' : ''}`} onClick={(e) => e.stopPropagation()}>
      <div className="input-gate-card">
        <div className="input-gate-title">{title}</div>
        <div className="input-gate-subtitle">{subtitle}</div>
        <div className="input-gate-grid">
          <label
            className={`input-gate-upload${audioFile ? ' done' : ''}${audioDropActive ? ' drag-over' : ''}`}
            onDragOver={onGateDragOver}
            onDragEnter={onAudioDragEnter}
            onDragLeave={onAudioDragLeave}
            onDrop={onAudioDrop}
          >
            <input type="file" hidden accept="audio/*" onChange={onAudioUpload} />
            <span className="input-gate-icon">{audioFile ? '✓' : '♪'}</span>
            <span>{audioFile ? 'AUDIO LOADED' : 'LOAD AUDIO'}</span>
            <span className="input-gate-upload-hint">
              {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
            </span>
            {audioFile && <span className="input-gate-file" title={audioFile.name}>{truncateFileName(audioFile.name)}</span>}
          </label>
          <label
            className={`input-gate-upload${midiData ? ' done' : ''}${midiDropActive ? ' drag-over' : ''}`}
            onDragOver={onGateDragOver}
            onDragEnter={onMidiDragEnter}
            onDragLeave={onMidiDragLeave}
            onDrop={onMidiDrop}
          >
            <input type="file" hidden accept=".mid,.midi,audio/midi,audio/x-midi,application/midi" onChange={onMidiUpload} />
            <span className="input-gate-icon">{midiData ? '✓' : '♩'}</span>
            <span>{midiData ? 'MIDI LOADED' : 'LOAD MIDI'}</span>
            <span className="input-gate-upload-hint">
              {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
            </span>
            {midiData && midiFileName && <span className="input-gate-file" title={midiFileName}>{truncateFileName(midiFileName)}</span>}
          </label>
        </div>
      </div>
    </div>
  );
}
