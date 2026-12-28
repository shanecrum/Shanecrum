// Odd-shaped areas built from simple pieces, and lengths made of several runs.
// An L-shaped deck is two rectangles; a deck with a hot tub cut-out subtracts a circle.

export type PieceKind = 'rect' | 'triangle' | 'circle' | 'half' | 'quarter' | 'known';

export interface Piece {
  id: string;
  kind: PieceKind;
  /** Subtract this piece (a cut-out) instead of adding it. */
  minus?: boolean;
  /** First size as typed: length, base, across or radius (ft). */
  a: string;
  /** Second size as typed: width, or a triangle's depth from its base (ft). Not used by circles. */
  b: string;
}

export const PIECE_KINDS: { kind: PieceKind; label: string; a: string; b?: string; hint?: string }[] = [
  { kind: 'rect', label: 'Rectangle', a: 'Length', b: 'Width' },
  {
    kind: 'triangle',
    label: 'Triangle',
    a: 'Base',
    b: 'Depth from base',
    hint: 'Depth from base is how far the point reaches out from the base edge, measured across the surface.',
  },
  { kind: 'circle', label: 'Circle', a: 'Across' },
  { kind: 'half', label: 'Half circle', a: 'Across' },
  { kind: 'quarter', label: 'Quarter circle', a: 'Radius' },
  { kind: 'known', label: 'Known area', a: 'Sq ft', hint: 'An area you already know, for example from a Claude 3D Builds model.' },
];

const num = (s: string | undefined) => {
  const n = parseFloat(s ?? '');
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Area of one piece in sq ft (always positive). */
export function pieceArea(p: Pick<Piece, 'kind' | 'a' | 'b'>): number {
  const a = num(p.a);
  const b = num(p.b);
  switch (p.kind) {
    case 'rect':
      return a * b;
    case 'triangle':
      return (a * b) / 2;
    case 'circle':
      return Math.PI * (a / 2) ** 2;
    case 'half':
      return (Math.PI * (a / 2) ** 2) / 2;
    case 'quarter':
      return (Math.PI * a * a) / 4;
    case 'known':
      return a;
  }
}

/** Pieces added together, cut-outs taken away. Never below zero. */
export function totalArea(pieces: Piece[]): number {
  const t = pieces.reduce((sum, p) => sum + (p.minus ? -1 : 1) * pieceArea(p), 0);
  return Math.max(0, t);
}

/** Total of several runs, e.g. ['40', '12.5', '30'] -> 82.5. */
export function totalRun(runs: string[]): number {
  return runs.reduce((sum, r) => sum + num(r), 0);
}

export function parsePieces(raw: string | undefined): Piece[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((p) => p && typeof p.kind === 'string') : [];
  } catch {
    return [];
  }
}

export function parseRuns(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map((x) => String(x ?? '')) : [];
  } catch {
    return [];
  }
}

export const runNumbers = (runs: string[]) => runs.map(num).filter((n) => n > 0);
