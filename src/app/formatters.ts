export const toHexColor = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export const getContrastColor = (n: number) => {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  const red = channel((n >> 16) & 0xff);
  const green = channel((n >> 8) & 0xff);
  const blue = channel(n & 0xff);
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#07111e' : '#f8fbff';
};

export const truncateFileName = (name: string, max = 28) => (
  name.length <= max ? name : `${name.slice(0, max - 1)}…`
);

export const formatTime = (seconds: number) => {
  const minute = Math.floor(seconds / 60);
  return `${minute}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
};
