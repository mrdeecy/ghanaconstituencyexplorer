export const REGION_COLORS: Record<string, string> = {
  'ahafo': '#7fb069', 'ashanti': '#e6aa68', 'bono': '#ca7df9', 'bono-east': '#f28f8f',
  'central': '#5fb4c9', 'eastern': '#a3c45a', 'greater-accra': '#e07a5f', 'north-east': '#81a4cd',
  'northern': '#d4b483', 'oti': '#6cc4a1', 'savannah': '#e9c46a', 'upper-east': '#b5838d',
  'upper-west': '#8fb8de', 'volta': '#f4a261', 'western': '#9c89b8', 'western-north': '#79c28b',
};

export const MUTED_FILL = '#dfe4ea';

export type Theme = 'light' | 'dark';

/**
 * Map colours that change with the theme. Region colours, district shades and the selected /
 * hover tones stay the same in both, so a region keeps its colour; only the greys, the edges
 * and the small marks around them change. In dark mode the edges take the backdrop colour, so
 * the regions read as tiles cut out of the dark page.
 */
export interface MapPalette {
  muted: string;     // regions outside the open one
  quiz: string;      // regions during a quiz
  edge: string;      // lines between regions and districts
  quizEdge: string;  // outline of a hovered block in a quiz
  inset: string;     // other regions on the assembly page locator
  insetEdge: string; // region outline on the assembly page map
  viewport: string;  // mini-map viewport rectangle
}
const PALETTES: Record<Theme, MapPalette> = {
  light: { muted: MUTED_FILL, quiz: '#d3dce6', edge: '#fff', quizEdge: '#475569', inset: '#e2e8f0', insetEdge: '#94a3b8', viewport: '#0f172a' },
  dark: { muted: '#2a3446', quiz: '#334155', edge: '#0b1220', quizEdge: '#cbd5e1', inset: '#2a3446', insetEdge: '#64748b', viewport: '#e2e8f0' },
};
export const mapPalette = (theme: Theme): MapPalette => PALETTES[theme];

/** amt in [-1, 1]: negative darkens toward black, positive lightens toward white. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** Varied shades of a region colour so neighbouring districts are distinguishable. */
export function districtFill(regionId: string, index: number): string {
  return shade(REGION_COLORS[regionId] ?? '#999999', -0.25 + (index % 6) * 0.11);
}

/**
 * Highlight for a district inside its region: the region's hue, more saturated and deeper
 * than any district shade (those span −25%..+30% lightness), so it stands out while
 * staying in the region's colour family.
 */
export function highlightColors(regionId: string): { fill: string; stroke: string } {
  const [h, s, l] = toHsl(REGION_COLORS[regionId] ?? '#94a3b8');
  return { fill: fromHsl(h, Math.min(1, s + 0.15), Math.min(l * 0.62, 0.42)), stroke: fromHsl(h, Math.min(1, s + 0.1), Math.min(l * 0.33, 0.24)) };
}

/**
 * A hovered district (map or panel list): it keeps its own fill and only its outline changes,
 * to the selection's deep tone, so the selected district stays the one solid shape.
 */
export function hoverColors(regionId: string): { stroke: string } {
  return { stroke: highlightColors(regionId).fill };
}

export interface RegionTint {
  /** selected assembly card */
  selFill: string; selBorder: string;
  /** outline of the card hovered in the list or on the map (its fill does not change) */
  hoverBorder: string;
  /** quiz banner gradient + border */
  bgFrom: string; bgTo: string; border: string;
  /** Play button (white text on it is always ≥ 4.5:1) */
  accent: string; accentHover: string;
  /** deep shade of the region hue, for icons / chevrons */
  ink: string;
}

const tintCache = new Map<string, RegionTint>();

/**
 * UI tints derived from a region's map colour, so panel highlights match the map. In dark mode
 * the washes are deep tones of the hue (light text reads on them) and the ink is light.
 */
export function regionTint(regionId: string, theme: Theme = 'light'): RegionTint {
  const key = theme + ':' + regionId;
  const hit = tintCache.get(key);
  if (hit) return hit;
  const [h, s0] = toHsl(REGION_COLORS[regionId] ?? '#94a3b8');
  const s = Math.min(s0, 0.6); // calm pastel washes
  let l = 0.38, accent = fromHsl(h, Math.min(1, s0 + 0.1), l);
  while (contrast(accent, '#ffffff') < 4.6 && l > 0.1) { l -= 0.02; accent = fromHsl(h, Math.min(1, s0 + 0.1), l); }
  const t: RegionTint = theme === 'dark' ? {
    selFill: fromHsl(h, s * 0.7, 0.24), selBorder: fromHsl(h, s * 0.8, 0.4),
    // the map's deep tone is too dark to see on a dark card: a lighter step of the same hue
    hoverBorder: fromHsl(h, Math.min(1, s0 + 0.1), 0.55),
    bgFrom: fromHsl(h, s * 0.6, 0.16), bgTo: fromHsl(h, s * 0.6, 0.21), border: fromHsl(h, s * 0.7, 0.32),
    accent, accentHover: fromHsl(h, Math.min(1, s0 + 0.1), Math.max(0.08, l - 0.07)),
    ink: fromHsl(h, Math.min(1, s0 + 0.1), 0.72),
  } : {
    selFill: fromHsl(h, s, 0.88), selBorder: fromHsl(h, s, 0.76),
    hoverBorder: highlightColors(regionId).fill, // same deep tone as the map outline
    bgFrom: fromHsl(h, s, 0.97), bgTo: fromHsl(h, s, 0.92), border: fromHsl(h, s, 0.82),
    accent, accentHover: fromHsl(h, Math.min(1, s0 + 0.1), Math.max(0.08, l - 0.07)),
    ink: fromHsl(h, Math.min(1, s0 + 0.1), Math.min(l, 0.3)),
  };
  tintCache.set(key, t);
  return t;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function toHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return '#' + ((1 << 24) | (f(0) << 16) | (f(8) << 8) | f(4)).toString(16).slice(1);
}
