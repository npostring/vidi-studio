import { memo, useRef, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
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
  onGateDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onAudioDragEnter: () => void;
  onAudioDragLeave: () => void;
  onAudioDrop: (e: DragEvent<HTMLDivElement>) => void;
  onAudioUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onMidiDragEnter: () => void;
  onMidiDragLeave: () => void;
  onMidiDrop: (e: DragEvent<HTMLDivElement>) => void;
  onMidiUpload: (e: ChangeEvent<HTMLInputElement>) => void;
};

export const InputGate = memo(function InputGate({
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
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const midiInputRef = useRef<HTMLInputElement | null>(null);

  const openPicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
    } catch {
      // fallback below
    }
    input.click();
  };

  const onUploadKeyDown = (e: KeyboardEvent<HTMLElement>, input: HTMLInputElement | null) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    openPicker(input);
  };

  return (
    <div
      className={`input-gate${shouldHighlight ? ' input-gate--highlight' : ''}`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="input-gate-card">
        <div className="input-gate-title">{title}</div>
        <div className="input-gate-subtitle">{subtitle}</div>
        <div className="input-gate-grid">
          <div
            className={`input-gate-upload${audioFile ? ' done' : ''}${audioDropActive ? ' drag-over' : ''}`}
            onDragOver={onGateDragOver}
            onDragEnter={onAudioDragEnter}
            onDragLeave={e => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              onAudioDragLeave();
            }}
            onDrop={onAudioDrop}
            role="button"
            tabIndex={0}
            aria-label={tip('Upload audio file', '音声ファイルをアップロード')}
            onClick={(e) => {
              e.stopPropagation();
              openPicker(audioInputRef.current);
            }}
            onKeyDown={(e) => onUploadKeyDown(e, audioInputRef.current)}
          >
            <input
              ref={audioInputRef}
              type="file"
              hidden
              aria-label="Audio file input"
              accept=".mp3,.wav,.m4a,.aac,.flac,.ogg,audio/*"
              onChange={onAudioUpload}
            />
            <span className="input-gate-icon">{audioFile ? '✓' : '♪'}</span>
            <span>{audioFile ? 'AUDIO LOADED' : 'LOAD AUDIO'}</span>
            <span className="input-gate-upload-hint">
              {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
            </span>
            {audioFile && <span className="input-gate-file" title={audioFile.name}>{truncateFileName(audioFile.name)}</span>}
          </div>
          <div
            className={`input-gate-upload${midiData ? ' done' : ''}${midiDropActive ? ' drag-over' : ''}`}
            onDragOver={onGateDragOver}
            onDragEnter={onMidiDragEnter}
            onDragLeave={e => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              onMidiDragLeave();
            }}
            onDrop={onMidiDrop}
            role="button"
            tabIndex={0}
            aria-label={tip('Upload MIDI file', 'MIDIファイルをアップロード')}
            onClick={(e) => {
              e.stopPropagation();
              openPicker(midiInputRef.current);
            }}
            onKeyDown={(e) => onUploadKeyDown(e, midiInputRef.current)}
          >
            <input
              ref={midiInputRef}
              type="file"
              hidden
              multiple
              aria-label="MIDI file input"
              accept=".mid,.midi,audio/midi,audio/x-midi,application/midi"
              onChange={onMidiUpload}
            />
            <span className="input-gate-icon">{midiData ? '✓' : '♩'}</span>
            <span>{midiData ? 'MIDI LOADED' : 'LOAD MIDI'}</span>
            <span className="input-gate-upload-hint">
              {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
            </span>
            {midiData && midiFileName && <span className="input-gate-file" title={midiFileName}>{truncateFileName(midiFileName)}</span>}
          </div>
        </div>
      </div>
    </div>
  );
});
