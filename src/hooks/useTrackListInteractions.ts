import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DragEvent, MouseEvent } from 'react';

type UseTrackListInteractionsArgs = {
  dragTrackId: number | null;
  dropTrackId: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  dragTrackIdRef: React.MutableRefObject<number | null>;
  setSelectedTrack: (track: number | null) => void;
  setActiveSettingsTab: (tab: 'style' | 'fx' | 'project') => void;
  setDragTrackId: Dispatch<SetStateAction<number | null>>;
  setDropTrackId: Dispatch<SetStateAction<number | null>>;
  setMutedTracks: Dispatch<SetStateAction<Record<number, boolean>>>;
  setSoloTracks: Dispatch<SetStateAction<Record<number, boolean>>>;
  reorderTracks: (sourceTrackId: number, targetTrackId: number) => void;
  openTrackColorPicker: (e: MouseEvent<HTMLElement>, trackId: number) => void;
};

export const useTrackListInteractions = ({
  dragTrackId,
  dropTrackId,
  mutedTracks,
  soloTracks,
  dragTrackIdRef,
  setSelectedTrack,
  setActiveSettingsTab,
  setDragTrackId,
  setDropTrackId,
  setMutedTracks,
  setSoloTracks,
  reorderTracks,
  openTrackColorPicker,
}: UseTrackListInteractionsArgs) => {
  const onTrackClick = useCallback((trackId: number) => {
    setSelectedTrack(trackId);
    setActiveSettingsTab('style');
  }, [setActiveSettingsTab, setSelectedTrack]);

  const onDragStart = useCallback((trackId: number, e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData('text/plain', String(trackId));
    e.dataTransfer.effectAllowed = 'move';
    setDragTrackId(trackId);
    dragTrackIdRef.current = trackId;
    setDropTrackId(trackId);
  }, [dragTrackIdRef, setDragTrackId, setDropTrackId]);

  const onDragOver = useCallback((trackId: number, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragTrackId === null) return;
    if (dropTrackId !== trackId) setDropTrackId(trackId);
  }, [dragTrackId, dropTrackId, setDropTrackId]);

  const finalizeDrop = useCallback((targetTrackId: number) => {
    const sourceTrackId = dragTrackIdRef.current;
    if (sourceTrackId === null) return;
    reorderTracks(sourceTrackId, targetTrackId);
    setDragTrackId(null);
    dragTrackIdRef.current = null;
    setDropTrackId(null);
  }, [dragTrackIdRef, reorderTracks, setDragTrackId, setDropTrackId]);

  const onDrop = useCallback((trackId: number, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    finalizeDrop(trackId);
  }, [finalizeDrop]);

  const onDragEnd = useCallback(() => {
    setDragTrackId(null);
    dragTrackIdRef.current = null;
    setDropTrackId(null);
  }, [dragTrackIdRef, setDragTrackId, setDropTrackId]);

  const onMuteToggle = useCallback((trackId: number) => {
    const next = !mutedTracks[trackId];
    setMutedTracks(prev => ({ ...prev, [trackId]: next }));
    if (next) setSoloTracks(prev => ({ ...prev, [trackId]: false }));
  }, [mutedTracks, setMutedTracks, setSoloTracks]);

  const onSoloToggle = useCallback((trackId: number) => {
    const next = !soloTracks[trackId];
    setSoloTracks(prev => ({ ...prev, [trackId]: next }));
    if (next) setMutedTracks(prev => ({ ...prev, [trackId]: false }));
  }, [setMutedTracks, setSoloTracks, soloTracks]);

  const onColorClick = useCallback((trackId: number, e: MouseEvent<HTMLElement>) => {
    openTrackColorPicker(e, trackId);
  }, [openTrackColorPicker]);

  return {
    onTrackClick,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onMuteToggle,
    onSoloToggle,
    onColorClick,
    finalizeDrop,
  };
};
