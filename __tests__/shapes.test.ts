import { getCalculator, readInputs, readRuns } from '../src/data/calculators';
import { pieceArea, totalArea, totalRun, Piece } from '../src/data/shapes';

const piece = (kind: Piece['kind'], a: string, b = '', minus = false): Piece => ({ id: kind + a + b, kind, a, b, minus });

test('area of each kind of piece', () => {
  expect(pieceArea(piece('rect', '12', '10'))).toBe(120);
  expect(pieceArea(piece('triangle', '8', '6'))).toBe(24);
  expect(pieceArea(piece('circle', '10'))).toBeCloseTo(78.54, 2);
  expect(pieceArea(piece('half', '10'))).toBeCloseTo(39.27, 2);
  expect(pieceArea(piece('quarter', '8'))).toBeCloseTo(50.27, 2);
  expect(pieceArea(piece('rect', '', '10'))).toBe(0);
});

test('an L-shaped deck with a round hot tub cut out', () => {
  const pieces = [piece('rect', '16', '12'), piece('rect', '8', '6'), piece('circle', '7', '', true)];
  expect(totalArea(pieces)).toBeCloseTo(192 + 48 - 38.48, 1);
  expect(totalArea([piece('rect', '4', '4'), piece('rect', '10', '10', true)])).toBe(0);
});

test('runs add up and ignore blanks', () => {
  expect(totalRun(['40', '', '12.5', 'x', '30'])).toBe(82.5);
});

test('pavers built from pieces use the pieces, not length x width', () => {
  const calc = getCalculator('pavers')!;
  const saved = {
    length: '99',
    width: '99',
    __mode: 'pieces',
    __pieces: JSON.stringify([piece('rect', '12', '10'), piece('quarter', '6')]),
    __edge: '48',
  };
  const v = readInputs(calc, saved);
  expect(v.__area).toBeCloseTo(148.27, 1);
  const r = Object.fromEntries(calc.compute(v)!.map((x) => [x.materialId, x.qty]));
  expect(r['pav-pavers']).toBe(159); // 148.3 sq ft + 7%
  expect(r['pav-edging']).toBe(6); // 48 ft in 8 ft pieces
  // turning pieces off goes back to the plain size
  expect(readInputs(calc, { ...saved, __mode: 'simple' }).__area).toBe(99 * 99);
});

test('an L-shaped deck: decking from the pieces, framing from the overall size', () => {
  const calc = getCalculator('deck')!;
  const saved = {
    length: '20',
    depth: '14',
    __mode: 'pieces',
    __pieces: JSON.stringify([piece('rect', '20', '8'), piece('rect', '10', '6')]),
    __edge: '42',
  };
  const r = Object.fromEntries(calc.compute(readInputs(calc, saved))!.map((x) => [x.materialId, x.qty]));
  expect(r['deck-boards']).toBe(32); // 220 sq ft: 459 ft of boards at 5.75 in. each, +10%, in 16 ft boards
  expect(r['deck-joists']).toBe(16); // every 16 in. along 20 ft
  expect(r['deck-fascia']).toBe(4); // 42 ft of open edge in 12 ft boards
});

test('a fence in three runs counts sections run by run', () => {
  const calc = getCalculator('fence')!;
  const saved = { __mode: 'runs', __runs: JSON.stringify(['20', '20', '20']), corners: '2' };
  const v = readInputs(calc, saved);
  expect(v.__run).toBe(60);
  const r = Object.fromEntries(calc.compute(v, readRuns(calc, saved))!.map((x) => [x.materialId, x.qty]));
  expect(r['fence-posts']).toBe(12); // 3 sections in each 20 ft run = 9, + 1 end + 2 corners
  expect(r['fence-rails']).toBe(27);
});

test('baseboard around an odd room uses the wall runs', () => {
  const calc = getCalculator('baseboard')!;
  const saved = { __mode: 'runs', __runs: JSON.stringify(['12', '8', '4', '6', '16', '14']), doors: '1' };
  const r = Object.fromEntries(calc.compute(readInputs(calc, saved))!.map((x) => [x.materialId, x.qty]));
  expect(r['base-boards']).toBe(4); // 60 - 3 = 57 ft, +10%, 16 ft boards
});
