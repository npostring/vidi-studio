import type { PreviewRenderOptions } from '../../core/engine/renderOptions';
import { NumberScrubber } from '../NumberScrubber';

type NoteAdvancedSubgroupProps = {
  tip: (en: string, ja: string) => string;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
};

export function NoteAdvancedSubgroup({
  tip,
  options,
  setOptions,
}: NoteAdvancedSubgroupProps) {
  return (
    <div className="inspector-subgroup">
      <NumberScrubber
        label="Note Thickness"
        tooltip={tip('Controls the visual thickness of note lines.', 'ノートの線の太さを調整します。')}
        value={options.noteThickness ?? 1}
        min={0.25}
        max={3}
        step={0.01}
        digits={2}
        unit="x"
        defaultValue={1}
        compact
        onPreview={next => setOptions(prev => ({ ...prev, noteThickness: next }))}
        onCommit={next => setOptions(prev => ({ ...prev, noteThickness: next }))}
      />
      <NumberScrubber
        label="Animation"
        tooltip={tip('Controls the strength of the note animation.', 'ノートのアニメーションの強さを調整します。')}
        value={options.noteAnimationAmount ?? 1}
        min={0}
        max={2}
        step={0.01}
        digits={2}
        unit="x"
        defaultValue={1}
        compact
        onPreview={next => setOptions(prev => ({ ...prev, noteAnimationAmount: next }))}
        onCommit={next => setOptions(prev => ({ ...prev, noteAnimationAmount: next }))}
      />
      <NumberScrubber
        label="Vibrato"
        tooltip={tip('Controls the visual depth of MIDI CC1 vibrato.', 'MIDI CC1によるビブラートの視覚的な深さを調整します。')}
        value={options.vibratoDepth ?? 1}
        min={0}
        max={2}
        step={0.01}
        digits={2}
        unit="x"
        defaultValue={1}
        compact
        onPreview={next => setOptions(prev => ({ ...prev, vibratoDepth: next }))}
        onCommit={next => setOptions(prev => ({ ...prev, vibratoDepth: next }))}
      />
      <NumberScrubber
        label="Pitch Bend"
        tooltip={tip('Controls the visual depth of MIDI pitch bend.', 'MIDIピッチベンドの視覚的な深さを調整します。')}
        value={options.pitchBendDepth ?? 1}
        min={0}
        max={2}
        step={0.01}
        digits={2}
        unit="x"
        defaultValue={1}
        compact
        onPreview={next => setOptions(prev => ({ ...prev, pitchBendDepth: next }))}
        onCommit={next => setOptions(prev => ({ ...prev, pitchBendDepth: next }))}
      />
      <NumberScrubber
        label="Center Position"
        tooltip={tip('Moves the note reaction point from left to right.', 'ノートが反応する位置を左から右へ調整します。')}
        value={options.noteReactionPosition ?? 0.5}
        min={0}
        max={1}
        step={0.01}
        digits={2}
        defaultValue={0.5}
        compact
        onPreview={next => setOptions(prev => ({ ...prev, noteReactionPosition: next }))}
        onCommit={next => setOptions(prev => ({ ...prev, noteReactionPosition: next }))}
      />
    </div>
  );
}
