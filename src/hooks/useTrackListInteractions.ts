import { useCallback } from 'react';
import type { Dispatch, MouseEvent, PointerEvent as ReactPointerEvent, SetStateAction } from 'react';
import { usePointerDragCapture } from './usePointerDragCapture';

type UseTrackListInteractionsArgs = {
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
  const { bindGlobalPointerDrag } = usePointerDragCapture();

  const onTrackClick = useCallback((trackId: number) => {
    setSelectedTrack(trackId);
    setActiveSettingsTab('style');
  }, [setActiveSettingsTab, setSelectedTrack]);

  const onDragStart = useCallback((trackId: number, e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const scrollContainer = e.currentTarget.closest('.tracks-list-scroll') as HTMLElement | null;
    setDragTrackId(trackId);
    dragTrackIdRef.current = trackId;
    setDropTrackId(trackId);

    const handleMove = (ev: PointerEvent) => {
      if (!scrollContainer) return;

      const containerRect = scrollContainer.getBoundingClientRect();
      const edgeMargin = 28;
      if (ev.clientY < containerRect.top + edgeMargin) {
        scrollContainer.scrollTop -= 8;
      } else if (ev.clientY > containerRect.bottom - edgeMargin) {
        scrollContainer.scrollTop += 8;
      }

      const rows = scrollContainer.querySelectorAll<HTMLElement>('[data-track-id]');
      let targetTrackId: number | null = null;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
          const parsed = Number(row.dataset.trackId);
          if (Number.isInteger(parsed)) targetTrackId = parsed;
          break;
        }
      }
      if (targetTrackId === null && rows.length > 0) {
        const firstRect = rows[0].getBoundingClientRect();
        const lastRect = rows[rows.length - 1].getBoundingClientRect();
        if (ev.clientY < firstRect.top) {
          const parsed = Number(rows[0].dataset.trackId);
          if (Number.isInteger(parsed)) targetTrackId = parsed;
        } else if (ev.clientY > lastRect.bottom) {
          const parsed = Number(rows[rows.length - 1].dataset.trackId);
          if (Number.isInteger(parsed)) targetTrackId = parsed;
        }
      }

      if (targetTrackId !== null && targetTrackId !== trackId) {
        reorderTracks(trackId, targetTrackId);
        setDropTrackId(targetTrackId);
      }
    };

    const handleEnd = () => {
      setDragTrackId(null);
      dragTrackIdRef.current = null;
      setDropTrackId(null);
    };

    bindGlobalPointerDrag(e.pointerId, e.currentTarget, handleMove, handleEnd);
  }, [bindGlobalPointerDrag, dragTrackIdRef, reorderTracks, setDragTrackId, setDropTrackId]);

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
    onMuteToggle,
    onSoloToggle,
    onColorClick,
  };
};
