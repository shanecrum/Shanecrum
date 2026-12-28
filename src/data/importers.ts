// Reads sizes out of what Claude 3D Builds gives you: an STL or 3MF file it exported,
// or a parts list / cut list / sizes copied as text. Everything here is plain math
// with no app code, so it can be tested on its own.

import { strFromU8, unzipSync } from 'fflate';

export type Unit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

/** How many feet one of each unit is. */
export const FT_PER: Record<Unit, number> = { mm: 1 / 304.8, cm: 1 / 30.48, m: 3.280839895, in: 1 / 12, ft: 1 };

export const UNIT_NAMES: Record<Unit, string> = { mm: 'millimeters', cm: 'centimeters', m: 'meters', in: 'inches', ft: 'feet' };

/** A triangle mesh: x, y, z for each corner, 9 numbers per triangle, in the file's own units. */
export type Mesh = number[];

// ---------- STL ----------

/** Reads an ASCII or binary STL. STL files carry no units; the user picks them. */
export function parseSTL(bytes: Uint8Array): Mesh {
  const isBinary = bytes.length >= 84 && 84 + 50 * readU32(bytes, 80) === bytes.length;
  if (isBinary) {
    const n = readU32(bytes, 80);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out: Mesh = new Array(n * 9);
    for (let t = 0; t < n; t++) {
      const at = 84 + t * 50 + 12; // skip the normal
      for (let k = 0; k < 9; k++) out[t * 9 + k] = view.getFloat32(at + k * 4, true);
    }
    return out;
  }
  const text = strFromU8(bytes);
  if (!/facet/i.test(text) || !/vertex/i.test(text)) throw new Error('This doesn\'t look like an STL file.');
  const out: Mesh = [];
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(+m[1], +m[2], +m[3]);
  return out.slice(0, out.length - (out.length % 9));
}

const readU32 = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

// ---------- 3MF ----------

const UNITS_3MF: Record<string, number> = {
  micron: 1 / 304800,
  millimeter: FT_PER.mm,
  centimeter: FT_PER.cm,
  meter: FT_PER.m,
  inch: FT_PER.in,
  foot: FT_PER.ft,
};

/** Reads a 3MF (a zip holding an XML model). Returns the mesh and how many feet one model unit is. */
export function parse3MF(bytes: Uint8Array): { mesh: Mesh; ftPerUnit: number; unitName: string } {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error('This doesn\'t look like a 3MF file.');
  }
  const name = Object.keys(files).find((f) => /\.model$/i.test(f) && /3d\//i.test(f)) ?? Object.keys(files).find((f) => /\.model$/i.test(f));
  if (!name) throw new Error('No 3D model was found inside this 3MF file.');
  const xml = strFromU8(files[name]);

  const unitName = (/<model\b[^>]*\bunit="([^"]+)"/i.exec(xml)?.[1] ?? 'millimeter').toLowerCase();
  const ftPerUnit = UNITS_3MF[unitName] ?? FT_PER.mm;

  const objects = new Map<string, { mesh: Mesh; components: { id: string; t: number[] | null }[] }>();
  const objRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/gi;
  let o: RegExpExecArray | null;
  while ((o = objRe.exec(xml))) {
    const id = attr(o[1], 'id');
    if (!id) continue;
    const body = o[2];
    const verts: number[] = [];
    for (const v of body.match(/<vertex\b[^>]*>/gi) ?? []) verts.push(num(attr(v, 'x')), num(attr(v, 'y')), num(attr(v, 'z')));
    const mesh: Mesh = [];
    for (const t of body.match(/<triangle\b[^>]*>/gi) ?? []) {
      for (const k of ['v1', 'v2', 'v3']) {
        const i = num(attr(t, k)) * 3;
        mesh.push(verts[i] ?? 0, verts[i + 1] ?? 0, verts[i + 2] ?? 0);
      }
    }
    const components = (body.match(/<component\b[^>]*>/gi) ?? []).map((c) => ({ id: attr(c, 'objectid') ?? '', t: matrix(attr(c, 'transform')) }));
    objects.set(id, { mesh, components });
  }

  const expand = (id: string, t: number[] | null, depth: number): Mesh => {
    const obj = objects.get(id);
    if (!obj || depth > 8) return [];
    let out = transform(obj.mesh, t);
    for (const c of obj.components) out = out.concat(transform(expand(c.id, c.t, depth + 1), t));
    return out;
  };

  const items = xml.match(/<item\b[^>]*>/gi) ?? [];
  let mesh: Mesh = [];
  if (items.length) for (const it of items) mesh = mesh.concat(expand(attr(it, 'objectid') ?? '', matrix(attr(it, 'transform')), 0));
  else for (const id of objects.keys()) mesh = mesh.concat(expand(id, null, 0));
  if (!mesh.length) throw new Error('The 3MF file has no shapes in it.');
  return { mesh, ftPerUnit, unitName };
}

const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag)?.[1];
const num = (s: string | undefined) => (s === undefined ? 0 : Number(s) || 0);
const matrix = (s: string | undefined) => {
  if (!s) return null;
  const m = s.trim().split(/\s+/).map(Number);
  return m.length === 12 && m.every(Number.isFinite) ? m : null;
};
/** 3MF transforms are 4x3 matrices applied as [x y z 1] x M. */
function transform(mesh: Mesh, m: number[] | null): Mesh {
  if (!m) return mesh;
  const out: Mesh = new Array(mesh.length);
  for (let i = 0; i < mesh.length; i += 3) {
    const x = mesh[i], y = mesh[i + 1], z = mesh[i + 2];
    out[i] = x * m[0] + y * m[3] + z * m[6] + m[9];
    out[i + 1] = x * m[1] + y * m[4] + z * m[7] + m[10];
    out[i + 2] = x * m[2] + y * m[5] + z * m[8] + m[11];
  }
  return out;
}

// ---------- measuring a mesh ----------

export interface MeshSize {
  /** Overall size along x, y and z, in feet. */
  x: number;
  y: number;
  z: number;
  /** Area seen from above (the shadow straight down), in sq ft. */
  footprint: number;
  triangles: number;
}

/** Overall size and footprint of a mesh. Z is up, as in 3D printing files. */
export function measureMesh(mesh: Mesh, ftPerUnit: number, grid = 160): MeshSize {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.length; i += 3) {
    const x = mesh[i], y = mesh[i + 1], z = mesh[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const triangles = Math.floor(mesh.length / 9);
  if (!triangles || !Number.isFinite(minX)) return { x: 0, y: 0, z: 0, footprint: 0, triangles: 0 };
  const w = maxX - minX, h = maxY - minY;

  // Footprint: mark grid cells whose centers fall inside any triangle seen from above.
  const step = Math.max(w, h) / grid || 1;
  const cols = Math.max(1, Math.ceil(w / step)), rows = Math.max(1, Math.ceil(h / step));
  const filled = new Uint8Array(cols * rows);
  for (let t = 0; t < mesh.length - 8; t += 9) {
    const ax = mesh[t], ay = mesh[t + 1], bx = mesh[t + 3], by = mesh[t + 4], cx = mesh[t + 6], cy = mesh[t + 7];
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-12) continue;
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - minX) / step));
    const c1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx, cx) - minX) / step));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - minY) / step));
    const r1 = Math.min(rows - 1, Math.floor((Math.max(ay, by, cy) - minY) / step));
    for (let r = r0; r <= r1; r++) {
      const py = minY + (r + 0.5) * step;
      for (let c = c0; c <= c1; c++) {
        if (filled[r * cols + c]) continue;
        const px = minX + (c + 0.5) * step;
        const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
        const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
        if (l1 >= -1e-9 && l2 >= -1e-9 && l1 + l2 <= 1 + 1e-9) filled[r * cols + c] = 1;
      }
    }
  }
  let count = 0;
  for (let i = 0; i < filled.length; i++) count += filled[i];
  const s = ftPerUnit;
  return { x: w * s, y: h * s, z: (maxZ - minZ) * s, footprint: count * step * step * s * s, triangles };
}

// ---------- sizes copied as text ----------

export interface FoundRect {
  label: string;
  a: number; // ft
  b: number; // ft
}
export interface FoundLength {
  label: string;
  ft: number;
}
export interface FoundSizes {
  rects: FoundRect[];
  lengths: FoundLength[];
  /** sq ft values written as areas, e.g. "Deck area: 220 sq ft". */
  areas: FoundLength[];
}

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(mm|millimet(er|re)s?)$/i, 'mm'],
  [/^(cm|centimet(er|re)s?)$/i, 'cm'],
  [/^(m|met(er|re)s?)$/i, 'm'],
  [/^(in|inch|inches|")$/i, 'in'],
  [/^(ft|foot|feet|')$/i, 'ft'],
];
const NUM = String.raw`(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+)`;
const UNIT = String.raw`(mm|millimet(?:er|re)s?|cm|centimet(?:er|re)s?|met(?:er|re)s?|m|inches|inch|in|feet|foot|ft|"|')`;

const toNumber = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .reduce((sum, part) => {
      const f = /^(\d+)\/(\d+)$/.exec(part);
      return sum + (f ? +f[1] / +f[2] : +part);
    }, 0);
const unitOf = (s: string | undefined): Unit | null => {
  if (!s) return null;
  for (const [re, u] of UNIT_WORDS) if (re.test(s.trim())) return u;
  return null;
};

/** One length with units, like 12' 6", 12 ft 6 in, 1500 mm or 36 1/2 in. Returns feet. */
const LENGTH = String.raw`${NUM}\s*${UNIT}(?:\s*${NUM}\s*(in|inches|inch|"))?`;
function lengthFeet(m: string[], at: number): number {
  const u = unitOf(m[at + 1]);
  if (!u) return 0;
  let ft = toNumber(m[at]) * FT_PER[u];
  if (u === 'ft' && m[at + 2]) ft += toNumber(m[at + 2]) / 12;
  return ft;
}

/** Finds rectangles (16 ft x 12 ft, 16 x 12 ft), single lengths and areas in pasted text. */
export function parseSizesText(text: string): FoundSizes {
  const found: FoundSizes = { rects: [], lengths: [], areas: [] };
  const clean = text
    .replace(/[\u2032\u2019]/g, "'")
    .replace(/[\u2033\u201d\u201c]/g, '"')
    .replace(/\u00d7/g, 'x')
    .replace(/\u00bd/g, ' 1/2')
    .replace(/\u00bc/g, ' 1/4')
    .replace(/\u00be/g, ' 3/4');

  const rectBoth = new RegExp(`${LENGTH}\\s*(?:x|by)\\s*${LENGTH}`, 'gi');
  const rectShared = new RegExp(`${NUM}\\s*(?:x|by)\\s*${NUM}\\s*${UNIT}(?![a-z])`, 'gi');
  const area = new RegExp(`${NUM}\\s*(?:sq\\.?\\s*(ft|feet|in|m)|square\\s+(feet|foot|meters?|inches)|(ft|m)\\s*(?:2|\\u00b2))`, 'gi');
  const single = new RegExp(`${LENGTH}(?![a-z])`, 'gi');

  for (const raw of clean.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    const label = labelOf(line);

    line = line.replace(area, (...m) => {
      const unit = (m[2] || m[3] || m[4] || '').toLowerCase();
      const n = toNumber(m[1]);
      const sq = unit.startsWith('m') ? n * 10.7639 : unit.startsWith('in') ? n / 144 : n;
      if (sq > 0) found.areas.push({ label, ft: sq });
      return ' ';
    });
    line = line.replace(rectBoth, (...m) => {
      const a = lengthFeet(m, 1);
      const b = lengthFeet(m, 5);
      if (a > 0 && b > 0) found.rects.push({ label, a, b });
      return ' ';
    });
    line = line.replace(rectShared, (...m) => {
      const u = unitOf(m[3]);
      if (u) found.rects.push({ label, a: toNumber(m[1]) * FT_PER[u], b: toNumber(m[2]) * FT_PER[u] });
      return ' ';
    });
    line.replace(single, (...m) => {
      const ft = lengthFeet(m, 1);
      if (ft > 0) found.lengths.push({ label, ft });
      return ' ';
    });
  }
  return found;
}

function labelOf(line: string): string {
  const head = line.split(/[:=\-\u2013\u2014]|\d/)[0] ?? '';
  return head.replace(/^[\s*\u2022\-#.)(]+/, '').replace(/[\s(@,]+$/, '').trim();
}

// ---------- showing sizes ----------

/** 12.5 -> "12 ft 6 in"; 0.75 -> "9 in"; rounds to the nearest 1/4 in. */
export function formatFtIn(ft: number): string {
  const totalQ = Math.round(ft * 48);
  let feet = Math.floor(totalQ / 48);
  let inches = (totalQ - feet * 48) / 4;
  if (inches >= 12) {
    feet += 1;
    inches -= 12;
  }
  const inText = inches ? `${String(inches).replace(/\.25$/, ' 1/4').replace(/\.5$/, ' 1/2').replace(/\.75$/, ' 3/4').replace(/^0 /, '')} in` : '';
  if (!feet) return inText || '0 in';
  return inText ? `${feet} ft ${inText}` : `${feet} ft`;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
