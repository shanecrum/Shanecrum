import { CALCULATORS, getCalculator, readInputs } from '../src/data/calculators';
import { getTemplate, TEMPLATES } from '../src/data/templates';

test('every calculator result points at a material in its template', () => {
  for (const calc of CALCULATORS) {
    const ids = new Set(getTemplate(calc.templateId).materials.map((m) => m.id));
    const big: Record<string, string> = {};
    calc.inputs.forEach((i) => (big[i.key] = i.kind === 'yesno' ? '1' : '10'));
    const results = calc.compute(readInputs(calc, big)) ?? [];
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(ids.has(r.materialId)).toBe(true);
      expect(Number.isInteger(r.qty)).toBe(true);
      expect(r.qty).toBeGreaterThanOrEqual(0);
    }
  }
});

test('calculators wait for the key sizes', () => {
  for (const calc of CALCULATORS) expect(calc.compute(readInputs(calc, {}))).toBeNull();
});

test('a 16 x 12 ft deck attached to the house', () => {
  const calc = getCalculator('deck')!;
  const r = Object.fromEntries(
    calc.compute(readInputs(calc, { length: '16', depth: '12' }))!.map((x) => [x.materialId, x.qty]),
  );
  expect(r['deck-boards']).toBe(29); // 26 rows x 16 ft = 416 ft, +10%, 16 ft boards
  expect(r['deck-joists']).toBe(13); // every 16 in. over 16 ft
  expect(r['deck-posts']).toBe(3); // one beam, posts every 8 ft
  expect(r['deck-concrete']).toBe(9);
  expect(r['deck-hangers']).toBe(13);
  expect(r['deck-screws']).toBe(2);
});

test('a 100 ft, 6 ft tall fence with one gate', () => {
  const calc = getCalculator('fence')!;
  const r = Object.fromEntries(
    calc.compute(readInputs(calc, { length: '100', gates: '1' }))!.map((x) => [x.materialId, x.qty]),
  );
  expect(r['fence-posts']).toBe(15); // 13 sections + 1, + 1 gate post
  expect(r['fence-rails']).toBe(39);
  expect(r['fence-pickets']).toBe(230);
  expect(r['fence-hinges']).toBe(1);
});

test('every project type except the blank one has a calculator', () => {
  const missing = TEMPLATES.filter((t) => t.id !== 'blank' && !getCalculator(t.id)).map((t) => t.id);
  expect(missing).toEqual([]);
});

test('a 12 x 14 ft room with a 10 ft ceiling gets a 42 in. fan and a downrod', () => {
  const calc = getCalculator('ceiling-fan')!;
  const r = calc.compute(readInputs(calc, { length: '12', width: '12', height: '10' }))!;
  expect(r.find((x) => x.materialId === 'cfan-fan')!.detail).toBe('36 to 42 in. blades');
  expect(r.find((x) => x.materialId === 'cfan-downrod')!.detail).toBe('about 12 in.');
});

test('a 38 x 82.5 in. rough opening is a 36 x 80 in. door', () => {
  const calc = getCalculator('front-door')!;
  const r = calc.compute(readInputs(calc, { width: '38', height: '82.5' }))!;
  expect(r.find((x) => x.materialId === 'fdoor-door')!.detail).toBe('36 x 80 in. door, 4.5 in. jamb');
});

test('30 ft of 1/4 in. caulk bead is two tubes', () => {
  const calc = getCalculator('backsplash-caulk')!;
  expect(calc.compute(readInputs(calc, { length: '30' }))![0].qty).toBe(2);
});
