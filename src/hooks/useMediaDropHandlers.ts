import { useCallback } from 'react';
import type { ChangeEvent, DragEvent, MutableRefObject } from 'react';
import { isAudioFile, isMidiFile } from '../core/audio/midiUtils';

type UseMediaDropHandlersArgs = {
  processAudioFile: (file: File) => Promise<void>;
  processMidiBatch: (files: File[]) => Promise<void>;
  previewDropDepthRef: MutableRefObject<number>;
  setAudioDropActive: (value: boolean) => void;
  setMidiDropActive: (value: boolean) => void;
  setPreviewFileDropActive: (value: boolean) => void;
  setStatusMessage: (message: string) => void;
  invalidAudioMessage: string;
};

const getDroppedAudioFile = (files: FileList) => {
  const candidates = Array.from(files);
  return candidates.find(isAudioFile) ?? candidates[0] ?? null;
};

export const useMediaDropHandlers = ({
  processAudioFile,
  processMidiBatch,
  previewDropDepthRef,
  setAudioDropActive,
  setMidiDropActive,
  setPreviewFileDropActive,
  setStatusMessage,
  invalidAudioMessage,
}: UseMediaDropHandlersArgs) => {
  const handleAudioUpload = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processAudioFile(file);
  }, [processAudioFile]);

  const handleMidiUpload = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    await processMidiBatch(files);
  }, [processMidiBatch]);

  const handleGateDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleAudioDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAudioDropActive(false);
    const file = getDroppedAudioFile(e.dataTransfer.files);
    if (!file) return;
    void processAudioFile(file);
  }, [processAudioFile, setAudioDropActive]);

  const handleMidiDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setMidiDropActive(false);
    const files = Array.from(e.dataTransfer.files);
    void processMidiBatch(files);
  }, [processMidiBatch, setMidiDropActive]);

  const handlePreviewFileDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current += 1;
    setPreviewFileDropActive(true);
  }, [previewDropDepthRef, setPreviewFileDropActive]);

  const handlePreviewFileDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handlePreviewFileDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = Math.max(0, previewDropDepthRef.current - 1);
    if (previewDropDepthRef.current === 0) setPreviewFileDropActive(false);
  }, [previewDropDepthRef, setPreviewFileDropActive]);

  const handlePreviewFileDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = 0;
    setPreviewFileDropActive(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (!dropped.length) return;
    const midis = dropped.filter(isMidiFile);
    const audio = dropped.find(isAudioFile) ?? null;
    if (audio) void processAudioFile(audio);
    if (midis.length > 0) void processMidiBatch(midis);
    if (!audio && midis.length === 0) {
      setStatusMessage(invalidAudioMessage);
    }
  }, [invalidAudioMessage, previewDropDepthRef, processAudioFile, processMidiBatch, setPreviewFileDropActive, setStatusMessage]);

  return {
    handleAudioUpload,
    handleMidiUpload,
    handleGateDragOver,
    handleAudioDrop,
    handleMidiDrop,
    handlePreviewFileDragEnter,
    handlePreviewFileDragOver,
    handlePreviewFileDragLeave,
    handlePreviewFileDrop,
  };
};
