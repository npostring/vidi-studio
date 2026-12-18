type ColorEditorValueFieldsProps = {
  tip: (en: string, ja: string) => string;
  colorLabel: string;
  valueLabel: string;
  hexValue: string;
  rgbDraft: { r: string; g: string; b: string };
  onHexInputChange: (rawText: string) => void;
  onHexCommit: (rawText: string) => void;
  onRgbChange: (channel: 'r' | 'g' | 'b', rawText: string) => void;
  onRgbCommit: (channel: 'r' | 'g' | 'b') => void;
};

export function ColorEditorValueFields({
  tip,
  colorLabel,
  valueLabel,
  hexValue,
  rgbDraft,
  onHexInputChange,
  onHexCommit,
  onRgbChange,
  onRgbCommit,
}: ColorEditorValueFieldsProps) {
  return (
    <div className="color-editor-values">
      <label className="color-editor-hex">
        <span>{valueLabel}</span>
        <input
          type="text"
          inputMode="text"
          spellCheck={false}
          maxLength={7}
          value={`#${hexValue}`}
          onChange={event => onHexInputChange(event.currentTarget.value)}
          onBlur={event => onHexCommit(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onHexCommit(event.currentTarget.value);
            }
          }}
          aria-label={tip(valueLabel, '16進数カラーコード')}
        />
      </label>
      {(['r', 'g', 'b'] as const).map(channel => (
        <label className="color-editor-number" key={channel}>
          <span>{channel.toUpperCase()}</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={rgbDraft[channel]}
            onChange={event => onRgbChange(channel, event.currentTarget.value)}
            onBlur={() => onRgbCommit(channel)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onRgbCommit(channel);
              }
            }}
            aria-label={tip(`${colorLabel} ${channel.toUpperCase()}`, `${channel.toUpperCase()}値`)}
          />
        </label>
      ))}
    </div>
  );
}
