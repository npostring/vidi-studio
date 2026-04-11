export const toHexColor = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export const truncateFileName = (name: string, max = 28) => (
  name.length <= max ? name : `${name.slice(0, max - 1)}…`
);

export const formatTime = (seconds: number) => {
  const minute = Math.floor(seconds / 60);
  return `${minute}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
};
