// Turns sizes read from a Claude 3D Builds file or pasted text into changes for one project:
// lines for the Measurements list, and values for the "Work out amounts" calculator.
// Nothing is changed until the user has seen the plan and tapped to use it.

import { Calculator } from './calculators';
import { FoundSizes, formatFtIn, MeshSize, round1 } from './importers';
import { Piece } from './shapes';

export interface ImportPlan {
  /** New lines for the project's Measurements list. */
  measurements: { label: string; value: string }[];
  /** Values to merge into the project's calculator inputs. */
  calcChanges: Record<string, string>;
  /** What the calculator will get, in plain words. */
  calcLines: string[];
}

const TAG = '3D Builds';
let seq = 0;
const pid = () => `imp${Date.now().toString(36)}${(seq++).toString(36)}`;

const inputUnit = (calc: Calculator, key: string) => calc.inputs.find((i) => i.key === key && i.kind === 'number')?.unit;
/** Writes a size in feet into an input, converting to inches if that input is in inches. */
function setSize(calc: Calculator, changes: Record<string, string>, lines: string[], key: string, ft: number): boolean {
  const unit = inputUnit(calc, key);
  if (unit !== 'ft' && unit !== 'in') return false;
  const label = calc.inputs.find((i) => i.key === key)!.label;
  const value = unit === 'in' ? round1(ft * 12) : Math.round(ft * 100) / 100;
  changes[key] = String(value);
  lines.push(`${label}: ${value} ${unit}`);
  return true;
}
const widthKey = (calc: Calculator) => (inputUnit(calc, 'width') ? 'width' : inputUnit(calc, 'depth') ? 'depth' : null);

/** Plan for the overall size and footprint measured from a 3D model. */
export function planFromModel(calc: Calculator | undefined, size: MeshSize): ImportPlan {
  const measurements = [
    { label: `${TAG}: overall size`, value: `${formatFtIn(size.x)} x ${formatFtIn(size.y)} x ${formatFtIn(size.z)} tall` },
    { label: `${TAG}: area seen from above`, value: `${Math.round(size.footprint)} sq ft` },
  ];
  const calcChanges: Record<string, string> = {};
  const calcLines: string[] = [];
  if (calc) {
    const runKind = calc.shape?.kind === 'run';
    if (runKind) {
      setSize(calc, calcChanges, calcLines, 'length', Math.max(size.x, size.y));
    } else {
      setSize(calc, calcChanges, calcLines, 'length', size.x);
      const wk = widthKey(calc);
      if (wk) setSize(calc, calcChanges, calcLines, wk, size.y);
    }
    const box = size.x * size.y;
    if (calc.shape?.kind === 'area' && size.footprint > 0 && size.footprint < box * 0.97) {
      const piece: Piece = { id: pid(), kind: 'known', a: String(round1(size.footprint)), b: '' };
      calcChanges.__mode = 'pieces';
      calcChanges.__pieces = JSON.stringify([piece]);
      calcLines.push(`Odd shape: a known area of ${round1(size.footprint)} sq ft (the model isn't a plain rectangle)`);
      if (calc.shape.edgeLabel) calcLines.push(`${calc.shape.edgeLabel}: still needs measuring`);
    }
  }
  return { measurements, calcChanges, calcLines };
}

/** Plan for sizes found in pasted text. */
export function planFromText(calc: Calculator | undefined, found: FoundSizes): ImportPlan {
  const name = (label: string, fallback: string) => `${TAG}: ${label || fallback}`;
  const measurements = [
    ...found.rects.map((r, i) => ({ label: name(r.label, `piece ${i + 1}`), value: `${formatFtIn(r.a)} x ${formatFtIn(r.b)}` })),
    ...found.lengths.map((l, i) => ({ label: name(l.label, `length ${i + 1}`), value: formatFtIn(l.ft) })),
    ...found.areas.map((a, i) => ({ label: name(a.label, `area ${i + 1}`), value: `${round1(a.ft)} sq ft` })),
  ];
  const calcChanges: Record<string, string> = {};
  const calcLines: string[] = [];
  if (calc) {
    const kind = calc.shape?.kind;
    const wk = widthKey(calc);
    const pieceCount = found.rects.length + found.areas.length;
    if (kind === 'run') {
      if (found.lengths.length >= 2) {
        calcChanges.__mode = 'runs';
        calcChanges.__runs = JSON.stringify(found.lengths.map((l) => String(Math.round(l.ft * 100) / 100)));
        calcLines.push(`${found.lengths.length} separate runs, ${round1(found.lengths.reduce((s, l) => s + l.ft, 0))} ft in all`);
      } else if (found.lengths.length === 1) {
        setSize(calc, calcChanges, calcLines, 'length', found.lengths[0].ft);
      }
    } else if (pieceCount === 1 && found.rects.length === 1 && inputUnit(calc, 'length') && wk) {
      setSize(calc, calcChanges, calcLines, 'length', found.rects[0].a);
      setSize(calc, calcChanges, calcLines, wk, found.rects[0].b);
    } else if (kind === 'area' && pieceCount > 0) {
      const pieces: Piece[] = [
        ...found.rects.map((r) => ({ id: pid(), kind: 'rect' as const, a: String(round1(r.a)), b: String(round1(r.b)) })),
        ...found.areas.map((a) => ({ id: pid(), kind: 'known' as const, a: String(round1(a.ft)), b: '' })),
      ];
      calcChanges.__mode = 'pieces';
      calcChanges.__pieces = JSON.stringify(pieces);
      calcLines.push(`Odd shape built from ${pieces.length} piece${pieces.length > 1 ? 's' : ''}`);
      if (found.rects.length && found.areas.length) {
        calcLines.push('Check the pieces: an area total and its parts would count twice');
      }
    } else if (found.rects.length === 1 && inputUnit(calc, 'length')) {
      setSize(calc, calcChanges, calcLines, 'length', found.rects[0].a);
      if (wk) setSize(calc, calcChanges, calcLines, wk, found.rects[0].b);
    }
  }
  return { measurements, calcChanges, calcLines };
}
