type SectionIconName =
  | 'tracks'
  | 'overlays'
  | 'note'
  | 'background'
  | 'post'
  | 'camera'
  | 'particles'
  | 'video'
  | 'timing'
  | 'info';

type SectionIconProps = {
  name: SectionIconName;
};

export function SectionIcon({ name }: SectionIconProps) {
  const common = {
    className: 'panel-heading-icon',
    width: 13,
    height: 13,
    viewBox: '0 0 24 24',
    fill: 'none',
    'aria-hidden': true,
  } as const;

  if (name === 'tracks') {
    return <svg {...common}><path d="M5 4v16M12 4v16M19 4v16M3 8h4M10 15h4M17 10h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
  }
  if (name === 'overlays') {
    return <svg {...common}><path d="m12 3 1.7 7.3L21 12l-7.3 1.7L12 21l-1.7-7.3L3 12l7.3-1.7L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
  }
  if (name === 'note') {
    return <svg {...common}><path d="M9 18.5a2.5 2.5 0 1 1-2-2.45V6l11-2v10.5a2.5 2.5 0 1 1-2-2.45V7.1L9 8.2v10.3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
  }
  if (name === 'background') {
    return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" /><path d="m5.5 17 4.2-4.2 3 2.7 2.1-2.1 3.7 3.6M8 9h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  if (name === 'post') {
    return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="9" cy="7" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="7" cy="17" r="2" fill="currentColor" /></svg>;
  }
  if (name === 'camera') {
    return <svg {...common}><path d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4v-10Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="12" cy="13.5" r="3" stroke="currentColor" strokeWidth="1.5" /></svg>;
  }
  if (name === 'particles') {
    return <svg {...common}><circle cx="7" cy="7" r="1.5" fill="currentColor" /><circle cx="16.5" cy="5" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="15.5" r="1.3" fill="currentColor" /><circle cx="6" cy="18" r="1" fill="currentColor" /><path d="M9 5.5 8 4M17 9l2-1M10 18l-1.5 1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>;
  }
  if (name === 'video') {
    return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" /><path d="m10 9 5 3-5 3V9Z" fill="currentColor" /></svg>;
  }
  if (name === 'timing') {
    return <svg {...common}><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5" /><path d="M12 7v5l3 2M9 3h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>;
  }
  return <svg {...common}><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" /><path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}
