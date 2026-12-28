// Icônes au trait, dessinées sur une grille de 24.
const line = (paths: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICON = {
  rabbit: line('<path d="M9.500 11C7.500 8.500 6.300 4.500 7.600 2.800c1.600-1.300 3.700 2.400 4 7M14.500 11c2-2.500 3.200-6.500 1.900-8.200-1.600-1.300-3.700 2.400-4 7"/><path d="M12 9.800c3.900 0 6.300 2.700 6.300 5.900 0 3.400-2.800 5.600-6.300 5.600s-6.300-2.200-6.300-5.600c0-3.200 2.400-5.900 6.300-5.900z"/><path d="M9.600 14.600v.1M14.400 14.600v.1M11.200 17.300h1.600L12 18.200z"/>'),
  board: line('<rect x="3.500" y="3.500" width="17" height="17"/><path d="M3.500 12h17M12 3.500v17"/><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor" stroke="none"/>'),
  pawn: line('<circle cx="12" cy="6" r="3.200"/><path d="M8.800 9.800h6.400M10.200 9.800c0 3.700-1 5.700-2.700 7.700h9c-1.700-2-2.700-4-2.700-7.700M6 21h12v-1.500a2 2 0 00-2-2H8a2 2 0 00-2 2z"/>'),
  king: line('<path d="M12 2.500v5M9.800 4.700h4.400M7 17c-2.300-1.900-3.700-3.900-3.700-5.800 0-2 1.500-3.300 3.500-3.300 2.300 0 4.200 1.700 5.200 4.300 1-2.600 2.900-4.300 5.200-4.300 2 0 3.500 1.300 3.500 3.300 0 1.900-1.400 3.900-3.700 5.800zM7 17v4h10v-4"/>'),
  close: line('<path d="M6 6l12 12M18 6L6 18"/>'),
  play: line('<path d="M7 4.5v15l12-7.5z"/>'),
  book: line('<path d="M12 6.5C10 5 7 4.500 3.500 4.500v14C7 18.500 10 19 12 20.500c2-1.500 5-2 8.500-2v-14C17 4.500 14 5 12 6.500zM12 6.500v14"/>'),
  target: line('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4"/>'),
  flag: line('<path d="M5 21V4M5 4.500h12l-2.500 4 2.500 4H5"/>'),
  chart: line('<path d="M4 20h16M6 16l4-5 3.500 3L19 6"/>'),
  undo: line('<path d="M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 010 10h-2"/>'),
  bulb: line('<path d="M9 18h6M10 21h4M8.500 15A6 6 0 1115.500 15c-.8.700-1 1.500-1 2.500h-5c0-1-.2-1.800-1-2.500z"/>'),
  flip: line('<path d="M7 4v14M7 4L3.500 7.500M7 4l3.500 3.500M17 20V6M17 20l3.500-3.500M17 20l-3.500-3.500"/>'),
  gear: line('<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>'),
  first: line('<path d="M18 6l-7 6 7 6M7 6v12"/>'),
  prev: line('<path d="M15 6l-7 6 7 6"/>'),
  next: line('<path d="M9 6l7 6-7 6"/>'),
  last: line('<path d="M6 6l7 6-7 6M17 6v12"/>'),
  sound: line('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>'),
  mute: line('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'),
  arrow: line('<path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"/>'),
  search: line('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'),
  list: line('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.500 6h.1M4.500 12h.1M4.500 18h.1" stroke-width="2.600"/>'),
  half: line('<path d="M6 19L18 5"/><path d="M6.500 5.500v5M5 6.800l1.500-1.300M14.500 14.500c.3-1.300 3.700-1.300 3.700.7 0 1.500-3.700 2.200-3.700 4.300h3.900"/>'),
  save: line('<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4.500 19.500h15"/>'),
  open: line('<path d="M12 15.500v-11M7.500 9L12 4.500 16.500 9M4.500 19.500h15"/>'),
  clock: line('<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.800 1.800M9.500 2.500h5"/>'),
  collapse: line('<path d="M13 6l-6 6 6 6M19 6l-6 6 6 6"/>'),
} as const;
export type IconName = keyof typeof ICON;
