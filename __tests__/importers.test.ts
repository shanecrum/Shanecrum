import { strToU8, zipSync } from 'fflate';
import { formatFtIn, FT_PER, measureMesh, parse3MF, parseSizesText, parseSTL } from '../src/data/importers';

/** Triangles for an axis-aligned box. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[][] {
  const p = (x: number, y: number, z: number) => [x, y, z];
  const q = (a: number[], b: number[], c: number[], d: number[]) => [[...a, ...b, ...c], [...a, ...c, ...d]];
  const [A, B, C, D] = [p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0)];
  const [E, F, G, H] = [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)];
  return [...q(A, D, C, B), ...q(E, F, G, H), ...q(A, B, F, E), ...q(B, C, G, F), ...q(C, D, H, G), ...q(D, A, E, H)];
}

function binarySTL(tris: number[][]): Uint8Array {
  const buf = new ArrayBuffer(84 + 50 * tris.length);
  const v = new DataView(buf);
  v.setUint32(80, tris.length, true);
  tris.forEach((t, i) => t.forEach((n, k) => v.setFloat32(84 + i * 50 + 12 + k * 4, n, true)));
  return new Uint8Array(buf);
}

function asciiSTL(tris: number[][]): Uint8Array {
  const body = tris
    .map((t) => `facet normal 0 0 0\n outer loop\n${[0, 3, 6].map((k) => `  vertex ${t[k]} ${t[k + 1]} ${t[k + 2]}`).join('\n')}\n endloop\nendfacet`)
    .join('\n');
  return strToU8(`solid deck\n${body}\nendsolid deck\n`);
}

// An L-shaped deck in mm: 4800 x 2400 plus 2400 x 1200, 900 tall.
const L_DECK = [...box(0, 0, 0, 4800, 2400, 900), ...box(0, 2400, 0, 2400, 3600, 900)];

test('binary STL: overall size and the L-shaped footprint', () => {
  const s = measureMesh(parseSTL(binarySTL(L_DECK)), FT_PER.mm);
  expect(s.x).toBeCloseTo(15.75, 2); // 4800 mm
  expect(s.y).toBeCloseTo(11.81, 2); // 3600 mm
  expect(s.z).toBeCloseTo(2.95, 2);
  const sqft = (4800 * 2400 + 2400 * 1200) / 304.8 ** 2; // 155.0 sq ft
  expect(Math.abs(s.footprint - sqft) / sqft).toBeLessThan(0.02);
});

test('ASCII STL reads the same as binary', () => {
  const a = measureMesh(parseSTL(asciiSTL(L_DECK)), FT_PER.mm);
  const b = measureMesh(parseSTL(binarySTL(L_DECK)), FT_PER.mm);
  expect(a.x).toBeCloseTo(b.x, 3);
  expect(a.footprint).toBeCloseTo(b.footprint, 1);
  expect(() => parseSTL(strToU8('hello'))).toThrow();
});

test('3MF: reads its units and moves pieces by their transforms', () => {
  const t = box(0, 0, 0, 1, 1, 1); // a 1-unit cube, built twice
  const verts: string[] = [];
  const tris: string[] = [];
  t.forEach((tri) => {
    const i = verts.length;
    for (let k = 0; k < 9; k += 3) verts.push(`<vertex x="${tri[k]}" y="${tri[k + 1]}" z="${tri[k + 2]}"/>`);
    tris.push(`<triangle v1="${i}" v2="${i + 1}" v3="${i + 2}"/>`);
  });
  const xml = `<?xml version="1.0"?><model unit="inch" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
    <resources><object id="1" type="model"><mesh><vertices>${verts.join('')}</vertices><triangles>${tris.join('')}</triangles></mesh></object></resources>
    <build><item objectid="1" transform="96 0 0 0 48 0 0 0 12 0 0 0"/><item objectid="1" transform="48 0 0 0 48 0 0 0 12 0 48 0"/></build></model>`;
  const zip = zipSync({ '3D/3dmodel.model': strToU8(xml), '[Content_Types].xml': strToU8('<Types/>') });
  const { mesh, ftPerUnit, unitName } = parse3MF(zip);
  expect(unitName).toBe('inch');
  const s = measureMesh(mesh, ftPerUnit);
  expect(s.x).toBeCloseTo(8, 5); // 96 in
  expect(s.y).toBeCloseTo(8, 5); // 48 + 48 in
  expect(s.z).toBeCloseTo(1, 5);
  expect(s.footprint).toBeCloseTo(32 + 16, 0); // 8 x 4 ft plus 4 x 4 ft
  expect(() => parse3MF(strToU8('not a zip'))).toThrow();
});

test('sizes copied as text', () => {
  const f = parseSizesText(
    [
      'Main deck: 16 ft x 12 ft',
      '• Landing — 6\' 6" x 4\'',
      'Bench 1800 x 450 mm',
      'Rail run A: 24 ft',
      'Rail run B: 10\' 6"',
      'Post height 36 1/2 in',
      'Total decking area: 220 sq ft',
      '4 × 2x4 studs',
    ].join('\n'),
  );
  expect(f.rects).toEqual([
    { label: 'Main deck', a: 16, b: 12 },
    { label: 'Landing', a: 6.5, b: 4 },
    { label: 'Bench', a: 1800 * FT_PER.mm, b: 450 * FT_PER.mm },
  ]);
  expect(f.lengths.map((l) => [l.label, +l.ft.toFixed(3)])).toEqual([
    ['Rail run A', 24],
    ['Rail run B', 10.5],
    ['Post height', 3.042],
  ]);
  expect(f.areas).toEqual([{ label: 'Total decking area', ft: 220 }]);
});

test('feet and inches read back nicely', () => {
  expect(formatFtIn(12.5)).toBe('12 ft 6 in');
  expect(formatFtIn(0.75)).toBe('9 in');
  expect(formatFtIn(15.748)).toBe('15 ft 9 in');
  expect(formatFtIn(3.0417)).toBe('3 ft 1/2 in');
});

import { getCalculator, readInputs, readRuns } from '../src/data/calculators';
import { planFromModel, planFromText } from '../src/data/importPlan';

test('an L-shaped deck model fills the overall size and a known area', () => {
  const calc = getCalculator('deck')!;
  const size = measureMesh(parseSTL(binarySTL(L_DECK)), FT_PER.mm);
  const plan = planFromModel(calc, size);
  expect(plan.calcChanges.length).toBe('15.75');
  expect(plan.calcChanges.depth).toBe('11.81');
  expect(plan.calcChanges.__mode).toBe('pieces');
  const v = readInputs(calc, plan.calcChanges);
  expect(Math.abs(v.__area - 155) / 155).toBeLessThan(0.02);
  expect(plan.measurements[0].value).toBe('15 ft 9 in x 11 ft 9 3/4 in x 2 ft 11 1/2 in tall');
});

test('pasted pieces become the patio shape, pasted runs become fence runs', () => {
  const patio = getCalculator('pavers')!;
  const p = planFromText(patio, parseSizesText('Main: 12 ft x 10 ft\nSide: 6 ft x 4 ft'));
  expect(readInputs(patio, p.calcChanges).__area).toBe(144);
  expect(p.measurements).toHaveLength(2);

  const fence = getCalculator('fence')!;
  const f = planFromText(fence, parseSizesText('North run: 40 ft\nEast run: 22\' 6"'));
  const saved = f.calcChanges;
  expect(readInputs(fence, saved).__run).toBe(62.5);
  expect(readRuns(fence, saved)).toEqual([40, 22.5]);

  const door = getCalculator('front-door')!;
  const d = planFromText(door, parseSizesText('Rough opening: 38 in x 82 1/2 in'));
  expect(d.calcLines).toHaveLength(0); // no length/width boxes on this calculator; sizes go to Measurements only
  expect(d.measurements[0].value).toBe('3 ft 2 in x 6 ft 10 1/2 in');
});
