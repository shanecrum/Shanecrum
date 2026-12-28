// Calculators that turn a project's measurements into material quantities.
// The numbers are rough planning estimates with some extra for waste.
// Each result says how it was worked out, so the user can sanity-check it.

import { parsePieces, parseRuns, runNumbers, totalArea, totalRun } from './shapes';

export interface CalcInput {
  key: string;
  label: string;
  /** Shown after the box, e.g. "ft". */
  unit: string;
  kind: 'number' | 'yesno';
  /** Starting value if the user hasn't entered one. */
  start?: string;
}

export interface CalcResult {
  /** Template material id this amount is for. */
  materialId: string;
  qty: number;
  /** Size or type to buy, e.g. "16 ft". */
  detail?: string;
  /** One line on how the number was worked out. */
  why: string;
}

/**
 * Lets an odd-shaped area be built from pieces (rectangles, triangles, circles, cut-outs),
 * or a length be made of several separate runs.
 */
export interface ShapeSpec {
  kind: 'area' | 'run';
  /** Plain inputs that the pieces or runs replace; hidden while those are in use. */
  replaces: string[];
  /** What is being measured, e.g. "deck surface". */
  what: string;
  /** The area (sq ft) or length (ft) from the plain inputs. */
  simple: (v: Record<string, number>) => number;
  /** Edge length from the plain inputs. Set it when some amounts depend on the edge. */
  simpleEdge?: (v: Record<string, number>) => number;
  /** Label for the edge-length box shown with pieces. */
  edgeLabel?: string;
  /** Extra line shown with the pieces. */
  note?: string;
}

export interface Calculator {
  templateId: string;
  inputs: CalcInput[];
  shape?: ShapeSpec;
  /**
   * Returns null until the key sizes are filled in.
   * Shaped calculators read v.__area, v.__edge or v.__run (see readInputs);
   * runs are the separate lengths when the user entered several.
   */
  compute: (v: Record<string, number>, runs?: number[]) => CalcResult[] | null;
}

const up = (n: number) => Math.max(0, Math.ceil(n - 1e-9));

const deck: Calculator = {
  templateId: 'deck',
  inputs: [
    { key: 'length', label: 'Deck length (along the house)', unit: 'ft', kind: 'number' },
    { key: 'depth', label: 'Deck depth (out from the house)', unit: 'ft', kind: 'number' },
    { key: 'attached', label: 'Attached to the house?', unit: '', kind: 'yesno', start: '1' },
    { key: 'railing', label: 'Railing length', unit: 'ft', kind: 'number', start: '0' },
    { key: 'steps', label: 'Stair steps', unit: '', kind: 'number', start: '0' },
  ],
  shape: {
    kind: 'area',
    replaces: [],
    what: 'deck surface',
    simple: (v) => v.length * v.depth,
    simpleEdge: (v) => v.length + 2 * v.depth,
    edgeLabel: 'Open edges (for fascia)',
    note: 'Keep the length and depth above at the widest points; they size the framing.',
  },
  compute: ({ length: L, depth: D, attached, railing, steps, __area: area, __shaped: shaped, __edge: edge }) => {
    if (!(L > 0 && D > 0 && area > 0)) return null;
    const beamRows = attached ? 1 : 2;
    const postsPerRow = up(L / 8) + 1;
    const posts = postsPerRow * beamRows;
    const joists = up((L * 12) / 16) + 1;
    const rows = up((D * 12) / 5.75);
    const boards = shaped ? up(((area * 12) / 5.75) * 1.1 / 16) : up((rows * L * 1.1) / 16);
    const out: CalcResult[] = [
      {
        materialId: 'deck-boards',
        qty: boards,
        detail: '16 ft',
        why: shaped ? `${Math.round(area)} sq ft of decking, plus 10% extra` : `${rows} rows of boards across ${D} ft, plus 10% extra`,
      },
      { materialId: 'deck-joists', qty: joists, detail: `${up(D)} ft or longer`, why: `One every 16 in. along ${L} ft` },
      { materialId: 'deck-posts', qty: posts, why: `${beamRows === 1 ? 'One beam' : 'Two beams'}, a post about every 8 ft` },
      { materialId: 'deck-beams', qty: beamRows * 2 * up(L / 16), detail: '16 ft, doubled', why: `Each beam is two boards along ${L} ft` },
      { materialId: 'deck-concrete', qty: posts * 3, detail: '80 lb bags', why: `About 3 bags for each of ${posts} posts` },
      { materialId: 'deck-tubes', qty: posts, why: 'One per post' },
      { materialId: 'deck-post-base', qty: posts, why: 'One per post' },
      { materialId: 'deck-ties', qty: joists * beamRows, why: 'One where each joist crosses a beam' },
      { materialId: 'deck-screws', qty: up(area / 100), detail: '5 lb boxes', why: `About one 5 lb box per 100 sq ft (${Math.round(area)} sq ft)` },
      { materialId: 'deck-fascia', qty: up((edge * 1.1) / 12), detail: '12 ft', why: `${Math.round(edge)} ft of open edges` },
      { materialId: 'deck-stain', qty: up(area / 150), why: 'About 150 sq ft per gallon' },
    ];
    if (attached) {
      out.push(
        { materialId: 'deck-ledger', qty: up(L / 16), detail: '16 ft', why: `Runs ${L} ft along the house` },
        { materialId: 'deck-hangers', qty: joists, why: 'One where each joist meets the ledger' },
        { materialId: 'deck-flashing', qty: up(L / 10), detail: '10 ft pieces', why: 'Covers the ledger' },
      );
    }
    if (railing > 0) {
      out.push(
        { materialId: 'deck-rail-posts', qty: up(railing / 6) + 1, why: 'A post about every 6 ft' },
        { materialId: 'deck-balusters', qty: up(railing * 3), why: 'About 3 per foot to keep gaps under 4 in.' },
        { materialId: 'deck-top-rail', qty: up(railing / 8) * 2, detail: '8 ft', why: 'A top and bottom rail' },
      );
    }
    if (steps > 0) {
      out.push(
        { materialId: 'deck-stringers', qty: 3, why: '3 stringers for stairs up to 36 in. wide' },
        { materialId: 'deck-treads', qty: steps * 2, why: `Two boards for each of ${steps} steps` },
      );
    }
    return out;
  },
};

const fence: Calculator = {
  templateId: 'fence',
  inputs: [
    { key: 'length', label: 'Total fence length', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Fence height', unit: 'ft', kind: 'number', start: '6' },
    { key: 'gates', label: 'Number of gates', unit: '', kind: 'number', start: '0' },
    { key: 'corners', label: 'Number of corners', unit: '', kind: 'number', start: '0' },
    { key: 'picket', label: 'Picket width', unit: 'in', kind: 'number', start: '5.5' },
  ],
  shape: {
    kind: 'run',
    replaces: ['length'],
    what: 'fence',
    simple: (v) => v.length,
    note: 'Count each bend where two runs meet as a corner above.',
  },
  compute: ({ height: H, gates, corners, picket, __run: L }, runs) => {
    if (!(L > 0 && H > 0)) return null;
    const list = runs && runs.length ? runs : [L];
    const sections = list.reduce((n, r) => n + up(r / 8), 0);
    const posts = sections + 1 + corners + gates;
    const railsEach = H >= 6 ? 3 : 2;
    const pickets = up(((L * 12) / (picket > 0 ? picket : 5.5)) * 1.05);
    const out: CalcResult[] = [
      { materialId: 'fence-posts', qty: posts, detail: `${up(H + 2)} ft`, why: `A post every 8 ft, plus corners and gates` },
      { materialId: 'fence-rails', qty: sections * railsEach, detail: '8 ft', why: `${railsEach} rails in each of ${sections} sections` },
      { materialId: 'fence-pickets', qty: pickets, detail: `${H} ft`, why: `${L} ft of fence, plus 5% extra` },
      { materialId: 'fence-concrete', qty: posts * 2, detail: '50 lb bags', why: `About 2 bags for each of ${posts} posts` },
      { materialId: 'fence-caps', qty: posts, why: 'One per post' },
      { materialId: 'fence-brackets', qty: sections * railsEach * 2, why: 'Two per rail' },
      { materialId: 'fence-nails', qty: up(L / 50), detail: '5 lb boxes', why: 'About one box per 50 ft' },
      { materialId: 'fence-stain', qty: up((L * H * 2) / 250), why: 'Both sides, about 250 sq ft per gallon' },
    ];
    if (gates > 0) {
      out.push(
        { materialId: 'fence-gate-kit', qty: gates, why: 'One per gate' },
        { materialId: 'fence-hinges', qty: gates, why: 'One pair per gate' },
        { materialId: 'fence-latch', qty: gates, why: 'One per gate' },
      );
    }
    return out;
  },
};

const shed: Calculator = {
  templateId: 'shed',
  inputs: [
    { key: 'length', label: 'Shed length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Shed width', unit: 'ft', kind: 'number' },
    { key: 'wall', label: 'Wall height', unit: 'ft', kind: 'number', start: '8' },
  ],
  compute: ({ length: L, width: W, wall: H }) => {
    if (!(L > 0 && W > 0 && H > 0)) return null;
    const floor = L * W;
    const perim = 2 * (L + W);
    const roof = (L + 2) * (W + 2) * 1.12; // 1 ft overhang, about a 6/12 pitch
    const rafterPairs = up((L * 12) / 24) + 1;
    return [
      { materialId: 'shed-floor', qty: up((floor / 32) * 1.1), detail: '4x8 sheets', why: `${floor} sq ft of floor, plus 10%` },
      { materialId: 'shed-floor-joists', qty: up((L * 12) / 16) + 1, detail: `${up(W)} ft`, why: `One every 16 in. along ${L} ft` },
      { materialId: 'shed-skids', qty: (W > 8 ? 3 : 2) * up(L / 12), detail: '12 ft', why: `${W > 8 ? 3 : 2} skids under the floor` },
      { materialId: 'shed-studs', qty: up(perim * 0.75) + 14, detail: `${H} ft`, why: `One every 16 in. around ${perim} ft of wall, plus corners and door` },
      { materialId: 'shed-plates', qty: up((perim * 3) / 8), detail: '8 ft', why: 'One bottom and two top plates' },
      { materialId: 'shed-siding', qty: up(((perim * H) / 32) * 1.1), detail: '4x8 sheets', why: `${perim * H} sq ft of wall, plus 10%` },
      { materialId: 'shed-rafters', qty: rafterPairs * 2, why: `Pairs every 24 in. along ${L} ft` },
      { materialId: 'shed-roof-sheathing', qty: up((roof / 32) * 1.1), detail: '4x8 sheets', why: `About ${Math.round(roof)} sq ft of roof with overhang` },
      { materialId: 'shed-shingles', qty: up((roof / 100) * 3 * 1.1), why: '3 bundles per 100 sq ft, plus 10%' },
      { materialId: 'shed-underlay', qty: up(roof / 400), why: 'About 400 sq ft per roll' },
      { materialId: 'shed-drip', qty: up((2 * (L + 2) + 2 * (W + 2) * 1.12) / 10), detail: '10 ft', why: 'Around the roof edges' },
      { materialId: 'shed-base', qty: up(((L + 2) * (W + 2) * (4 / 12)) / 0.5), detail: '0.5 cu ft bags', why: '4 in. deep, 1 ft wider than the shed' },
    ];
  },
};

const gardenBed: Calculator = {
  templateId: 'garden-bed',
  inputs: [
    { key: 'length', label: 'Bed length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Bed width', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Bed height', unit: 'in', kind: 'number', start: '11' },
    { key: 'count', label: 'Number of beds', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ length: L, width: W, height: Hin, count }) => {
    const n = count > 0 ? count : 1;
    if (!(L > 0 && W > 0 && Hin > 0)) return null;
    const courses = up(Hin / 7.25);
    const soilCuFt = L * W * (Hin / 12) * n;
    return [
      { materialId: 'bed-boards', qty: up((courses * (2 * L + 2 * W)) / 8) * n, detail: '2x8, 8 ft', why: `${courses} row${courses > 1 ? 's' : ''} of boards around each bed` },
      { materialId: 'bed-posts', qty: 4 * n, detail: `${up(Hin)} in. long`, why: 'One in each corner' },
      { materialId: 'bed-screws', qty: up(n / 2), why: 'About one box per two beds' },
      { materialId: 'bed-soil', qty: up(soilCuFt / 1.5), detail: '1.5 cu ft bags', why: `${Math.round(soilCuFt)} cu ft to fill` },
      { materialId: 'bed-cloth', qty: up((L * W * n) / 30), detail: '3 x 10 ft rolls', why: 'Covers the bottom of each bed' },
    ];
  },
};

const tileFloor: Calculator = {
  templateId: 'tile-floor',
  inputs: [
    { key: 'length', label: 'Room length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Room width', unit: 'ft', kind: 'number' },
  ],
  shape: { kind: 'area', replaces: ['length', 'width'], what: 'floor', simple: (v) => v.length * v.width },
  compute: ({ __area: area }) => {
    if (!(area > 0)) return null;
    return [
      { materialId: 'tile-tile', qty: up(area * 1.1), why: `${Math.round(area)} sq ft, plus 10% for cuts` },
      { materialId: 'tile-backer', qty: up((area / 15) * 1.1), detail: '3x5 sheets', why: '15 sq ft per sheet, plus 10%' },
      { materialId: 'tile-thinset', qty: up(area / 60), detail: '50 lb bags', why: 'About 60 sq ft per bag, check the bag' },
      { materialId: 'tile-grout', qty: up(area / 100), detail: '25 lb bags', why: 'About 100 sq ft per bag for 12 in. tile' },
      { materialId: 'tile-backer-screws', qty: up(area / 100), why: 'About one box per 100 sq ft' },
      { materialId: 'tile-spacers', qty: 1, why: 'One bag covers most bathrooms' },
    ];
  },
};

const paintRoom: Calculator = {
  templateId: 'paint-room',
  inputs: [
    { key: 'length', label: 'Room length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Room width', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Ceiling height', unit: 'ft', kind: 'number', start: '8' },
    { key: 'doors', label: 'Doors', unit: '', kind: 'number', start: '1' },
    { key: 'windows', label: 'Windows', unit: '', kind: 'number', start: '1' },
  ],
  shape: {
    kind: 'area',
    replaces: ['length', 'width'],
    what: 'floor (the same as the ceiling)',
    simple: (v) => v.length * v.width,
    simpleEdge: (v) => 2 * (v.length + v.width),
    edgeLabel: 'Wall length all the way around',
  },
  compute: ({ height: H, doors, windows, __area: area, __edge: perim }) => {
    if (!(area > 0 && H > 0)) return null;
    const walls = Math.max(0, perim * H - doors * 20 - windows * 15);
    const out: CalcResult[] = [
      { materialId: 'paint-ceiling', qty: up((area * 2) / 350), why: `${Math.round(area)} sq ft of ceiling, two coats` },
      { materialId: 'paint-roller', qty: 2, why: 'One for walls, one for the ceiling' },
    ];
    if (walls > 0) {
      out.unshift(
        { materialId: 'paint-wall', qty: up((walls * 2) / 350), why: `${Math.round(walls)} sq ft of wall, two coats` },
        { materialId: 'paint-primer', qty: up(walls / 350), why: 'One coat on the walls' },
        { materialId: 'paint-tape', qty: up((perim * 2) / 60), why: 'Along the ceiling and baseboards' },
      );
    }
    return out;
  },
};

const vinylPlank: Calculator = {
  templateId: 'vinyl-plank',
  inputs: [
    { key: 'length', label: 'Room length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Room width', unit: 'ft', kind: 'number' },
    { key: 'perBox', label: 'Sq ft in each box', unit: 'sq ft', kind: 'number', start: '20' },
  ],
  shape: {
    kind: 'area',
    replaces: ['length', 'width'],
    what: 'floor',
    simple: (v) => v.length * v.width,
    simpleEdge: (v) => 2 * (v.length + v.width),
    edgeLabel: 'Wall length all the way around',
  },
  compute: ({ perBox, __area: area, __edge: edge }) => {
    if (!(area > 0)) return null;
    const box = perBox > 0 ? perBox : 20;
    const out: CalcResult[] = [
      { materialId: 'lvp-planks', qty: up((area * 1.1) / box), why: `${Math.round(area)} sq ft plus 10%, ${box} sq ft a box` },
      { materialId: 'lvp-underlay', qty: up(area / 100), detail: '100 sq ft rolls', why: 'Only if your planks have no pad' },
      { materialId: 'lvp-spacers', qty: 1, why: 'One pack is enough' },
    ];
    if (edge > 0) out.push({ materialId: 'lvp-quarter', qty: up((edge / 8) * 1.1), detail: '8 ft', why: 'Around the room, plus 10%' });
    return out;
  },
};

// A 10.1 oz caulk tube holds about 18 cubic inches.
const TUBE_CU_IN = 18;
/** Tubes needed for a bead of the given width (and the same depth) in inches. */
const tubesFor = (feet: number, bead: number) => up((feet * 12 * bead * bead * 1.15) / TUBE_CU_IN);
/** Smallest stock size that is at least n. */
const stock = (n: number, sizes: number[]) => sizes.find((x) => x >= n) ?? sizes[sizes.length - 1];

const drywall: Calculator = {
  templateId: 'drywall-patch',
  inputs: [
    { key: 'small', label: 'Holes under 6 in.', unit: '', kind: 'number' },
    { key: 'big', label: 'Holes 6 in. or bigger', unit: '', kind: 'number' },
  ],
  compute: ({ small, big }) => {
    if (!(small > 0 || big > 0)) return null;
    const out: CalcResult[] = [
      { materialId: 'dw-mud', qty: 1, why: 'One tub covers several patches' },
      { materialId: 'dw-sand', qty: 1, why: 'One sponge is enough' },
    ];
    if (small > 0) out.push({ materialId: 'dw-patch-kit', qty: up(small), why: 'One self-adhesive patch per small hole' });
    if (big > 0) {
      out.push(
        { materialId: 'dw-sheet', qty: up(big / 4), detail: '2 x 2 ft panels', why: 'One panel gives about 4 patches up to 10 in.' },
        { materialId: 'dw-backer', qty: up(big * 2), why: 'Two strips behind each big patch' },
        { materialId: 'dw-screws', qty: 1, why: 'One box is plenty' },
        { materialId: 'dw-mesh', qty: 1, why: 'Tape over the patch seams' },
      );
    }
    return out;
  },
};

const bathFan: Calculator = {
  templateId: 'bath-fan',
  inputs: [
    { key: 'length', label: 'Bathroom length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Bathroom width', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Ceiling height', unit: 'ft', kind: 'number', start: '8' },
    { key: 'duct', label: 'Duct run to the outside', unit: 'ft', kind: 'number', start: '8' },
  ],
  shape: { kind: 'area', replaces: ['length', 'width'], what: 'bathroom floor', simple: (v) => v.length * v.width },
  compute: ({ height: H, duct, __area: area }) => {
    if (!(area > 0)) return null;
    const cfm = Math.max(50, up((area * (H > 0 ? H : 8)) / 8 / 10) * 10);
    return [
      { materialId: 'bfan-fan', qty: 1, detail: `${cfm} CFM or more`, why: `About 1 CFM per sq ft of floor for ${Math.round(area)} sq ft, 50 at the least` },
      { materialId: 'bfan-duct', qty: up(duct / 8), detail: '8 ft pieces', why: `${duct} ft from the fan to the outside` },
      { materialId: 'bfan-clamps', qty: 2, why: 'One at each end of the duct' },
      { materialId: 'bfan-foil-tape', qty: 1, why: 'Seal both duct joints' },
      { materialId: 'bfan-wire-nuts', qty: 1, why: 'One pack' },
    ];
  },
};

const leakyFaucet: Calculator = {
  templateId: 'leaky-faucet',
  inputs: [
    { key: 'handles', label: 'Handles on the faucet', unit: '', kind: 'number' },
    { key: 'faucets', label: 'Faucets to fix', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ handles, faucets }) => {
    if (!(handles > 0)) return null;
    const n = faucets > 0 ? faucets : 1;
    return [
      { materialId: 'lfau-cartridge', qty: up(handles * n), why: 'One for each handle; take the old one to the store' },
      { materialId: 'lfau-orings', qty: up(n), why: 'One kit per faucet' },
      { materialId: 'lfau-grease', qty: 1, why: 'One small tub lasts years' },
      { materialId: 'lfau-tape', qty: 1, why: 'One roll' },
    ];
  },
};

const sinkFaucet: Calculator = {
  templateId: 'sink-faucet',
  inputs: [
    { key: 'reach', label: 'Shutoff valve to faucet', unit: 'in', kind: 'number' },
    { key: 'faucets', label: 'Faucets to install', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ reach, faucets }) => {
    if (!(reach > 0)) return null;
    const n = faucets > 0 ? faucets : 1;
    const line = stock(reach + 3, [12, 16, 20, 24, 30, 36]);
    return [
      { materialId: 'sfau-faucet', qty: up(n), why: 'One per sink' },
      { materialId: 'sfau-lines', qty: up(n), detail: `${line} in.`, why: `${reach} in. plus a few inches of slack` },
      { materialId: 'sfau-tape', qty: 1, why: 'One roll' },
      { materialId: 'sfau-putty', qty: 1, why: 'One tub' },
      { materialId: 'sfau-caulk', qty: 1, why: 'One tube' },
    ];
  },
};

const reseedLawn: Calculator = {
  templateId: 'reseed-lawn',
  inputs: [
    { key: 'length', label: 'Area length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Area width', unit: 'ft', kind: 'number' },
    { key: 'bare', label: 'Bare soil (not overseeding)?', unit: '', kind: 'yesno', start: '0' },
    { key: 'seedCover', label: 'Sq ft one seed bag covers (new lawn, see bag)', unit: 'sq ft', kind: 'number', start: '1000' },
    { key: 'fertCover', label: 'Sq ft one fertilizer bag covers (see bag)', unit: 'sq ft', kind: 'number', start: '5000' },
  ],
  shape: { kind: 'area', replaces: ['length', 'width'], what: 'lawn to seed', simple: (v) => v.length * v.width },
  compute: ({ bare, seedCover, fertCover, __area: area }) => {
    if (!(area > 0)) return null;
    const perBag = (seedCover > 0 ? seedCover : 1000) * (bare ? 1 : 2);
    const out: CalcResult[] = [
      { materialId: 'lawn-seed', qty: up(area / perBag), why: `${Math.round(area)} sq ft${bare ? '' : ', at about half the new-lawn rate for overseeding'}` },
      { materialId: 'lawn-starter', qty: up(area / (fertCover > 0 ? fertCover : 5000)), why: 'Using the coverage on the bag' },
      { materialId: 'lawn-straw', qty: up(area / 1000), why: 'About one bale per 1,000 sq ft, spread thin' },
    ];
    if (bare) {
      out.push({ materialId: 'lawn-topsoil', qty: up((area * 0.25) / 12), detail: '1 cu ft bags', why: 'A 1/4 in. layer over the bare soil' });
    }
    return out;
  },
};

const concreteRepair: Calculator = {
  templateId: 'concrete-repair',
  inputs: [
    { key: 'cracks', label: 'Total crack length', unit: 'ft', kind: 'number' },
    { key: 'crackWidth', label: 'Typical crack width', unit: 'in', kind: 'number', start: '0.25' },
    { key: 'patchArea', label: 'Chipped area to patch', unit: 'sq ft', kind: 'number', start: '0' },
    { key: 'patchDepth', label: 'Patch depth', unit: 'in', kind: 'number', start: '0.5' },
    { key: 'sealArea', label: 'Area to seal afterward', unit: 'sq ft', kind: 'number', start: '0' },
  ],
  compute: ({ cracks, crackWidth, patchArea, patchDepth, sealArea }) => {
    if (!(cracks > 0 || patchArea > 0)) return null;
    const w = crackWidth > 0 ? crackWidth : 0.25;
    const out: CalcResult[] = [];
    if (cracks > 0) {
      out.push({ materialId: 'crep-filler', qty: tubesFor(cracks, Math.min(w, 0.5)), detail: '10 oz tubes', why: `${cracks} ft of crack about ${w} in. wide and as deep, plus 15%` });
      if (w > 0.25) out.push({ materialId: 'crep-backer', qty: up(cracks / 20), detail: '20 ft packs', why: 'Fills the depth of wide cracks so the filler stays shallow' });
    }
    if (patchArea > 0) {
      const cuft = (patchArea * (patchDepth > 0 ? patchDepth : 0.5)) / 12;
      out.push(
        { materialId: 'crep-patch', qty: up((cuft * 1.1) / 0.3), detail: '40 lb size', why: `About ${cuft.toFixed(2)} cu ft to fill; a 40 lb container fills about 0.3 cu ft, check yours` },
        { materialId: 'crep-bonding', qty: 1, why: 'One bottle primes the patch areas' },
      );
    }
    if (sealArea > 0) out.push({ materialId: 'crep-sealer', qty: up(sealArea / 200), why: 'About 200 sq ft per gallon, check the can' });
    return out;
  },
};

const concreteOverlay: Calculator = {
  templateId: 'concrete-overlay',
  inputs: [
    { key: 'length', label: 'Sidewalk length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Sidewalk width', unit: 'ft', kind: 'number' },
    { key: 'thick', label: 'Layer thickness', unit: 'in', kind: 'number', start: '0.125' },
    { key: 'bagCover', label: 'Sq ft one bag covers at 1/8 in. (see bag)', unit: 'sq ft', kind: 'number', start: '90' },
    { key: 'cracks', label: 'Cracks to fill first', unit: 'ft', kind: 'number', start: '0' },
  ],
  shape: { kind: 'area', replaces: ['length', 'width'], what: 'surface to resurface', simple: (v) => v.length * v.width },
  compute: ({ thick, bagCover, cracks, __area: area }) => {
    if (!(area > 0)) return null;
    const t = thick > 0 ? thick : 0.125;
    const perBag = ((bagCover > 0 ? bagCover : 90) * 0.125) / t;
    const out: CalcResult[] = [
      { materialId: 'cover-resurfacer', qty: up((area * 1.15) / perBag), why: `${Math.round(area)} sq ft at ${t} in., plus 15% for the rough aggregate` },
      { materialId: 'cover-cleaner', qty: up(area / 500), why: 'About one jug per 500 sq ft, check the jug' },
      { materialId: 'cover-buckets', qty: 2, why: 'Mix in one while you pour the other' },
      { materialId: 'cover-sealer', qty: up(area / 200), why: 'About 200 sq ft per gallon, check the can' },
    ];
    if (cracks > 0) out.push({ materialId: 'cover-filler', qty: tubesFor(cracks, 0.25), detail: '10 oz tubes', why: `${cracks} ft of crack` });
    return out;
  },
};

const screenDoor: Calculator = {
  templateId: 'screen-door',
  inputs: [
    { key: 'width', label: 'Opening width (smallest)', unit: 'in', kind: 'number' },
    { key: 'height', label: 'Opening height (smallest)', unit: 'in', kind: 'number' },
    { key: 'doors', label: 'Doors', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ width: W, height: H, doors }) => {
    if (!(W > 0 && H > 0)) return null;
    const n = doors > 0 ? doors : 1;
    return [
      { materialId: 'sdoor-door', qty: up(n), detail: `fits ${W} x ${H} in.`, why: 'Doors are sold by the opening they fit; check the box' },
      { materialId: 'sdoor-closer', qty: up(n), why: 'One per door (heavy storm doors may use two)' },
      { materialId: 'sdoor-handle', qty: up(n), why: 'One set per door, if not included' },
      { materialId: 'sdoor-sweep', qty: up(n), why: 'One per door' },
      { materialId: 'sdoor-shims', qty: 1, why: 'One pack' },
      { materialId: 'sdoor-screws', qty: 1, why: 'One box' },
      { materialId: 'sdoor-caulk', qty: up(n), why: 'One tube per door' },
    ];
  },
};

const dishwasher: Calculator = {
  templateId: 'dishwasher',
  inputs: [
    { key: 'width', label: 'Opening width', unit: 'in', kind: 'number' },
    { key: 'reach', label: 'Distance to the hot water valve', unit: 'ft', kind: 'number', start: '4' },
    { key: 'hardwired', label: 'Hardwired (no plug)?', unit: '', kind: 'yesno', start: '0' },
  ],
  compute: ({ width: W, reach, hardwired }) => {
    if (!(W > 0)) return null;
    const line = stock(reach + 1, [4, 5, 6, 8, 10]);
    const out: CalcResult[] = [
      { materialId: 'dish-unit', qty: 1, detail: `${W >= 24 ? 24 : 18} in. wide`, why: W >= 24 ? 'Standard size for a 24 in. opening' : 'Compact size for a narrow opening' },
      { materialId: 'dish-line', qty: 1, detail: `${line} ft`, why: `${reach} ft to the valve plus slack` },
      { materialId: 'dish-tape', qty: 1, why: 'One roll' },
      { materialId: 'dish-clamp', qty: 1, why: 'Holds the drain hose' },
      { materialId: 'dish-brackets', qty: 1, why: 'Usually in the box; buy if missing' },
    ];
    if (!hardwired) out.push({ materialId: 'dish-cord', qty: 1, why: 'Needed when it plugs into an outlet' });
    else out.push({ materialId: 'dish-wire-nuts', qty: 1, why: 'For the hardwired connection' });
    return out;
  },
};

const frontDoor: Calculator = {
  templateId: 'front-door',
  inputs: [
    { key: 'width', label: 'Rough opening width', unit: 'in', kind: 'number' },
    { key: 'height', label: 'Rough opening height', unit: 'in', kind: 'number' },
    { key: 'jamb', label: 'Wall thickness (jamb depth)', unit: 'in', kind: 'number', start: '4.5' },
  ],
  compute: ({ width: W, height: H, jamb }) => {
    if (!(W > 0 && H > 0)) return null;
    const flashFt = (2 * H + W) / 12;
    return [
      { materialId: 'fdoor-door', qty: 1, detail: `${W - 2} x ${H - 2.5} in. door, ${jamb} in. jamb`, why: 'Rough opening is usually the door plus 2 in. wide and 2.5 in. tall' },
      { materialId: 'fdoor-shims', qty: 2, why: 'Two packs for the hinge and latch sides' },
      { materialId: 'fdoor-screws', qty: 1, why: 'One box' },
      { materialId: 'fdoor-flash-tape', qty: up(flashFt / 25), detail: `${up(flashFt)} ft needed`, why: 'Around the sides and top; assumes 25 ft rolls, check yours' },
      { materialId: 'fdoor-foam', qty: 1, why: 'One can fills the gaps around one door' },
      { materialId: 'fdoor-caulk', qty: 2, why: 'Outside trim and the sill' },
      { materialId: 'fdoor-trim', qty: 3, detail: `${up(H / 12 + 0.5)} ft`, why: 'Two sides and the top' },
      { materialId: 'fdoor-sill', qty: 1, why: 'One under the threshold' },
    ];
  },
};

const newWindow: Calculator = {
  templateId: 'new-window',
  inputs: [
    { key: 'width', label: 'Opening width (smallest)', unit: 'in', kind: 'number' },
    { key: 'height', label: 'Opening height (smallest)', unit: 'in', kind: 'number' },
    { key: 'count', label: 'Windows this size', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ width: W, height: H, count }) => {
    if (!(W > 0 && H > 0)) return null;
    const n = count > 0 ? count : 1;
    const perimFt = ((2 * (W + H)) / 12) * n;
    return [
      { materialId: 'nwin-window', qty: up(n), detail: `fits ${W} x ${H} in.`, why: 'Order by your smallest measurements' },
      { materialId: 'nwin-shims', qty: up(n), why: 'One pack per window' },
      { materialId: 'nwin-screws', qty: up(n / 3), why: 'One box does a few windows' },
      { materialId: 'nwin-flash-tape', qty: up(perimFt / 25), detail: `${up(perimFt)} ft needed`, why: 'Around each window; assumes 25 ft rolls, check yours' },
      { materialId: 'nwin-foam', qty: up(n / 2), why: 'One can fills about two windows' },
      { materialId: 'nwin-backer', qty: up(perimFt / 20), detail: '20 ft packs', why: 'Behind the outside caulk' },
      { materialId: 'nwin-caulk', qty: tubesFor(perimFt, 0.375), why: `${up(perimFt)} ft of 3/8 in. bead` },
      { materialId: 'nwin-trim', qty: 4 * up(n), why: 'Four sides per window' },
    ];
  },
};

const backsplashCaulk: Calculator = {
  templateId: 'backsplash-caulk',
  inputs: [
    { key: 'length', label: 'Joint length', unit: 'ft', kind: 'number' },
    { key: 'bead', label: 'Bead width', unit: 'in', kind: 'number', start: '0.25' },
  ],
  compute: ({ length: L, bead }) => {
    if (!(L > 0)) return null;
    return [
      { materialId: 'bcaulk-caulk', qty: tubesFor(L, bead > 0 ? bead : 0.25), why: `${L} ft of ${bead || 0.25} in. bead, plus 15%` },
      { materialId: 'bcaulk-remover', qty: 1, why: 'One tube' },
      { materialId: 'bcaulk-tape', qty: 1, why: 'One roll covers both edges' },
    ];
  },
};

const gate: Calculator = {
  templateId: 'gate',
  inputs: [
    { key: 'width', label: 'Opening between posts', unit: 'in', kind: 'number' },
    { key: 'height', label: 'Gate height', unit: 'ft', kind: 'number', start: '4' },
    { key: 'double', label: 'Double gate (two doors)?', unit: '', kind: 'yesno', start: '0' },
    { key: 'newPosts', label: 'New posts needed', unit: '', kind: 'number', start: '0' },
  ],
  compute: ({ width: W, height: H, double, newPosts }) => {
    if (!(W > 0 && H > 0)) return null;
    const leaves = double ? 2 : 1;
    const leafW = (W - 1) / leaves / 12; // about 1/2 in. gap each side
    const diag = Math.sqrt(leafW * leafW + H * H);
    const frameFt = leaves * (2 * leafW + 2 * H + diag);
    const out: CalcResult[] = [
      { materialId: 'gate-frame', qty: up((frameFt * 1.1) / 8), detail: '8 ft', why: 'Top, bottom, sides and a diagonal brace for each door' },
      { materialId: 'gate-pickets', qty: up((W / 5.5) * 1.05), detail: `${H} ft`, why: `${W} in. of 5.5 in. pickets` },
      { materialId: 'gate-kit', qty: leaves, why: 'One per door' },
      { materialId: 'gate-hinges', qty: leaves, why: 'One pair per door' },
      { materialId: 'gate-latch', qty: 1, why: 'One per gate' },
      { materialId: 'gate-cable', qty: leaves, why: 'One per door' },
      { materialId: 'gate-screws', qty: 1, why: 'One box' },
      { materialId: 'gate-stain', qty: up((W / 12) * H * 2 / 250), why: 'Both sides, about 250 sq ft per gallon' },
    ];
    if (newPosts > 0) {
      out.push(
        { materialId: 'gate-post', qty: up(newPosts), detail: `${up(H + 3)} ft`, why: 'Set about 3 ft deep for a gate' },
        { materialId: 'gate-concrete', qty: up(newPosts) * 2, detail: '50 lb bags', why: 'About 2 bags per post' },
      );
    }
    return out;
  },
};

const outletSwitch: Calculator = {
  templateId: 'outlet-switch',
  inputs: [
    { key: 'outlets', label: 'Regular outlets', unit: '', kind: 'number' },
    { key: 'gfci', label: 'GFCI outlets', unit: '', kind: 'number' },
    { key: 'switches', label: 'Switches', unit: '', kind: 'number' },
    { key: 'dimmers', label: 'Dimmers', unit: '', kind: 'number' },
  ],
  compute: ({ outlets, gfci, switches, dimmers }) => {
    const total = outlets + gfci + switches + dimmers;
    if (!(total > 0)) return null;
    const out: CalcResult[] = [];
    if (outlets > 0) out.push({ materialId: 'osw-outlet', qty: up(outlets), why: 'One each' });
    if (gfci > 0) out.push({ materialId: 'osw-gfci', qty: up(gfci), why: 'One each' });
    if (switches > 0) out.push({ materialId: 'osw-switch', qty: up(switches), why: 'One each' });
    if (dimmers > 0) out.push({ materialId: 'osw-dimmer', qty: up(dimmers), why: 'One each' });
    out.push(
      { materialId: 'osw-plates', qty: up(total), why: 'One per device (gang boxes with two need a 2-gang plate)' },
      { materialId: 'osw-wire-nuts', qty: 1, why: 'One pack' },
    );
    return out;
  },
};

const ceilingFan: Calculator = {
  templateId: 'ceiling-fan',
  inputs: [
    { key: 'length', label: 'Room length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Room width', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Ceiling height', unit: 'ft', kind: 'number', start: '8' },
  ],
  shape: { kind: 'area', replaces: ['length', 'width'], what: 'room floor', simple: (v) => v.length * v.width },
  compute: ({ height: H, __area: area }) => {
    if (!(area > 0)) return null;
    const span = area <= 75 ? '29 to 36 in.' : area <= 144 ? '36 to 42 in.' : area <= 225 ? '44 to 50 in.' : area <= 400 ? '50 to 54 in.' : '56 in. or more';
    const out: CalcResult[] = [
      { materialId: 'cfan-fan', qty: 1, detail: `${span} blades`, why: `Common size guide for ${Math.round(area)} sq ft` },
      { materialId: 'cfan-brace', qty: 1, why: 'The box must be rated for a fan' },
      { materialId: 'cfan-wire-nuts', qty: 1, why: 'One pack' },
    ];
    if (H >= 9) {
      const rod = H >= 13 ? 36 : (H - 8) * 6; // 9 ft: 6 in., 10 ft: 12 in., 11 ft: 18 in., 12 ft: 24 in.
      out.push({ materialId: 'cfan-downrod', qty: 1, detail: `about ${Math.min(36, Math.max(6, Math.round(rod)))} in.`, why: 'Keeps the blades about 8 to 9 ft off the floor' });
    }
    return out;
  },
};

const toilet: Calculator = {
  templateId: 'toilet',
  inputs: [
    { key: 'roughIn', label: 'Rough-in (wall to bolt center)', unit: 'in', kind: 'number' },
    { key: 'count', label: 'Toilets', unit: '', kind: 'number', start: '1' },
  ],
  compute: ({ roughIn, count }) => {
    if (!(roughIn > 0)) return null;
    const n = up(count > 0 ? count : 1);
    const ri = stock(roughIn - 0.5, [10, 12, 14]);
    return [
      { materialId: 'toil-toilet', qty: n, detail: `${ri} in. rough-in`, why: `Your measurement is ${roughIn} in.` },
      { materialId: 'toil-wax', qty: n, why: 'Never reuse a wax ring' },
      { materialId: 'toil-bolts', qty: n, why: 'A fresh set per toilet' },
      { materialId: 'toil-line', qty: n, detail: '12 in.', why: 'One per toilet' },
      { materialId: 'toil-shims', qty: 1, why: 'One pack' },
      { materialId: 'toil-caulk', qty: 1, why: 'One tube' },
    ];
  },
};

const lightFixture: Calculator = {
  templateId: 'light-fixture',
  inputs: [
    { key: 'fixtures', label: 'Fixtures', unit: '', kind: 'number' },
    { key: 'bulbs', label: 'Bulbs in each fixture', unit: '', kind: 'number', start: '1' },
    { key: 'boxes', label: 'Boxes to replace', unit: '', kind: 'number', start: '0' },
  ],
  compute: ({ fixtures, bulbs, boxes }) => {
    if (!(fixtures > 0)) return null;
    const out: CalcResult[] = [
      { materialId: 'lfix-fixture', qty: up(fixtures), why: 'One each' },
      { materialId: 'lfix-bulbs', qty: up((fixtures * (bulbs > 0 ? bulbs : 1)) / 4), detail: '4-packs', why: `${up(fixtures * (bulbs > 0 ? bulbs : 1))} bulbs` },
      { materialId: 'lfix-wire-nuts', qty: 1, why: 'One pack' },
    ];
    if (boxes > 0) out.push({ materialId: 'lfix-box', qty: up(boxes), why: 'One each' });
    return out;
  },
};

const disposal: Calculator = {
  templateId: 'disposal',
  inputs: [
    { key: 'units', label: 'Disposals', unit: '', kind: 'number' },
    { key: 'plug', label: 'Outlet under the sink?', unit: '', kind: 'yesno', start: '1' },
    { key: 'dishwasher', label: 'Dishwasher drains into it?', unit: '', kind: 'yesno', start: '1' },
  ],
  compute: ({ units, plug, dishwasher }) => {
    if (!(units > 0)) return null;
    const n = up(units);
    const out: CalcResult[] = [
      { materialId: 'disp-unit', qty: n, why: 'One per sink' },
      { materialId: 'disp-putty', qty: 1, why: 'One tub' },
      { materialId: 'disp-trap', qty: n, why: 'The old trap rarely lines up' },
    ];
    if (plug) out.push({ materialId: 'disp-cord', qty: n, why: 'Needed to plug in, if not included' });
    else out.push({ materialId: 'disp-wire-nuts', qty: 1, why: 'For a hardwired connection' });
    if (dishwasher) out.push({ materialId: 'disp-clamp', qty: n, why: 'For the dishwasher drain hose' });
    return out;
  },
};

const backsplashTile: Calculator = {
  templateId: 'backsplash-tile',
  inputs: [
    { key: 'length', label: 'Backsplash length', unit: 'ft', kind: 'number' },
    { key: 'height', label: 'Backsplash height', unit: 'in', kind: 'number' },
    { key: 'edges', label: 'Open edges needing trim', unit: 'ft', kind: 'number', start: '0' },
  ],
  shape: {
    kind: 'area',
    replaces: ['height'],
    what: 'wall to tile (in feet)',
    simple: (v) => (v.length * v.height) / 12,
    note: 'Keep the length above; it sizes the caulk along the counter.',
  },
  compute: ({ length: L, edges, __area: area }) => {
    if (!(area > 0)) return null;
    const out: CalcResult[] = [
      { materialId: 'bst-tile', qty: up(area * 1.1), why: `${Math.round(area)} sq ft, plus 10% for cuts` },
      { materialId: 'bst-mastic', qty: up(area / 40), detail: '1 gallon tubs', why: 'About 40 sq ft per gallon, check the tub' },
      { materialId: 'bst-grout', qty: up(area / 75), detail: '10 lb bags', why: 'Roughly 75 sq ft per bag for subway tile; check the bag' },
      { materialId: 'bst-spacers', qty: 1, why: 'One bag' },
      { materialId: 'bst-sealer', qty: 1, why: 'One bottle' },
    ];
    if (L > 0) out.push({ materialId: 'bst-caulk', qty: tubesFor(L, 0.25), why: `${L} ft along the counter` });
    if (edges > 0) out.push({ materialId: 'bst-edge', qty: up(edges / 8), detail: '8 ft pieces', why: `${edges} ft of open edge` });
    return out;
  },
};

const regroutTub: Calculator = {
  templateId: 'regrout-tub',
  inputs: [
    { key: 'caulk', label: 'Caulk joint length', unit: 'ft', kind: 'number' },
    { key: 'tile', label: 'Tile area to regrout', unit: 'sq ft', kind: 'number', start: '0' },
  ],
  compute: ({ caulk, tile }) => {
    if (!(caulk > 0 || tile > 0)) return null;
    const out: CalcResult[] = [{ materialId: 'rgt-cleaner', qty: 1, why: 'One bottle' }];
    if (caulk > 0) {
      out.push(
        { materialId: 'rgt-caulk', qty: tubesFor(caulk, 0.25), why: `${caulk} ft of 1/4 in. bead, plus 15%` },
        { materialId: 'rgt-remover', qty: 1, why: 'One tube' },
      );
    }
    if (tile > 0) {
      out.push(
        { materialId: 'rgt-grout', qty: up(tile / 75), detail: '10 lb bags', why: 'Roughly 75 sq ft per bag; check the bag' },
        { materialId: 'rgt-sealer', qty: 1, why: 'One bottle' },
      );
    }
    return out;
  },
};

const baseboard: Calculator = {
  templateId: 'baseboard',
  inputs: [
    { key: 'length', label: 'Room length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Room width', unit: 'ft', kind: 'number' },
    { key: 'doors', label: 'Doorways', unit: '', kind: 'number', start: '1' },
    { key: 'board', label: 'Board length you will buy', unit: 'ft', kind: 'number', start: '16' },
  ],
  shape: { kind: 'run', replaces: ['length', 'width'], what: 'wall length', simple: (v) => 2 * (v.length + v.width) },
  compute: ({ doors, board, __run: walls }) => {
    if (!(walls > 0)) return null;
    const run = Math.max(0, walls - 3 * doors);
    const b = board > 0 ? board : 16;
    return [
      { materialId: 'base-boards', qty: up((run * 1.1) / b), detail: `${b} ft`, why: `${Math.round(run)} ft around the room minus doorways, plus 10%` },
      { materialId: 'base-nails', qty: 1, why: 'One box' },
      { materialId: 'base-caulk', qty: up(run / 40), why: 'About 40 ft of thin bead per tube' },
      { materialId: 'base-filler', qty: 1, why: 'One tub for nail holes' },
      { materialId: 'base-paint', qty: up((run * 0.33 * 2) / 100), why: 'Two coats on 4 in. tall trim' },
    ];
  },
};

const shelves: Calculator = {
  templateId: 'shelves',
  inputs: [
    { key: 'count', label: 'Shelves', unit: '', kind: 'number' },
    { key: 'length', label: 'Shelf length', unit: 'in', kind: 'number', start: '36' },
  ],
  compute: ({ count, length: len }) => {
    if (!(count > 0)) return null;
    const n = up(count);
    const each = Math.max(2, Math.floor((len > 0 ? len : 36) / 16) + 1);
    return [
      { materialId: 'shelf-boards', qty: n, detail: `${len || 36} in. long`, why: 'One each' },
      { materialId: 'shelf-brackets', qty: n * each, why: `${each} per shelf, about one per stud` },
      { materialId: 'shelf-screws', qty: 1, why: 'One box' },
      { materialId: 'shelf-anchors', qty: 1, why: 'For brackets that miss a stud' },
    ];
  },
};

const gutters: Calculator = {
  templateId: 'gutters',
  inputs: [
    { key: 'length', label: 'Total gutter length', unit: 'ft', kind: 'number' },
    { key: 'downspouts', label: 'Downspouts', unit: '', kind: 'number', start: '2' },
    { key: 'height', label: 'Gutter height off the ground', unit: 'ft', kind: 'number', start: '10' },
    { key: 'guard', label: 'Length of one guard piece', unit: 'ft', kind: 'number', start: '4' },
  ],
  shape: { kind: 'run', replaces: ['length'], what: 'gutter', simple: (v) => v.length },
  compute: ({ downspouts, height: H, guard, __run: L }) => {
    if (!(L > 0)) return null;
    const ladder = stock(H + 7, [16, 20, 24, 28, 32]);
    const out: CalcResult[] = [
      { materialId: 'gut-guards', qty: up(L / (guard > 0 ? guard : 4)), why: `${L} ft of gutter` },
      { materialId: 'gut-hangers', qty: up(L / 2), why: 'About one every 2 ft' },
      { materialId: 'gut-sealant', qty: up(L / 40), why: 'For seams and corners, about one tube per 40 ft' },
      { materialId: 'gut-screws', qty: 1, why: 'One box' },
      { materialId: 'gut-ladder', qty: 1, detail: `${ladder} ft`, why: 'About 7 ft longer than the gutter height; check the ladder\'s label' },
    ];
    if (downspouts > 0) {
      out.push(
        { materialId: 'gut-downspout', qty: up(downspouts) * up(H / 10), detail: '10 ft', why: `${H} ft down for each downspout` },
        { materialId: 'gut-splash', qty: up(downspouts), why: 'One under each downspout' },
      );
    }
    return out;
  },
};

const weatherstrip: Calculator = {
  templateId: 'weatherstrip',
  inputs: [
    { key: 'doors', label: 'Outside doors', unit: '', kind: 'number' },
    { key: 'windows', label: 'Windows', unit: '', kind: 'number' },
    { key: 'winEdge', label: 'Edge length of a typical window', unit: 'ft', kind: 'number', start: '14' },
    { key: 'roll', label: 'Length of one weatherstrip roll', unit: 'ft', kind: 'number', start: '17' },
    { key: 'outlets', label: 'Outlets and switches on outside walls', unit: '', kind: 'number', start: '0' },
  ],
  compute: ({ doors, windows, winEdge, roll, outlets }) => {
    if (!(doors > 0 || windows > 0)) return null;
    const feet = doors * 17 + windows * (winEdge > 0 ? winEdge : 14);
    const out: CalcResult[] = [
      { materialId: 'ws-foam', qty: up((feet * 1.1) / (roll > 0 ? roll : 17)), why: `About ${Math.round(feet)} ft of edges, plus 10%` },
    ];
    if (doors > 0) out.push({ materialId: 'ws-sweep', qty: up(doors), why: 'One per door' });
    if (windows > 0) out.push({ materialId: 'ws-film', qty: up(windows / 5), detail: '5-window kits', why: 'Only for drafty windows you won\'t open in winter' });
    if (outlets > 0) out.push({ materialId: 'ws-gaskets', qty: up(outlets / 12), detail: 'about 12 a pack', why: 'One behind each plate' });
    return out;
  },
};

const pavers: Calculator = {
  templateId: 'pavers',
  inputs: [
    { key: 'length', label: 'Patio length', unit: 'ft', kind: 'number' },
    { key: 'width', label: 'Patio width', unit: 'ft', kind: 'number' },
    { key: 'base', label: 'Gravel base depth', unit: 'in', kind: 'number', start: '4' },
    { key: 'openSides', label: 'Open edges needing edging', unit: 'ft', kind: 'number', start: '0' },
  ],
  shape: {
    kind: 'area',
    replaces: ['length', 'width'],
    what: 'patio',
    simple: (v) => v.length * v.width,
    simpleEdge: (v) => 2 * (v.length + v.width),
    edgeLabel: 'Edge length all the way around',
  },
  compute: ({ base, openSides, __area: area, __edge: perim }) => {
    if (!(area > 0)) return null;
    const baseCuFt = (area * (base > 0 ? base : 4)) / 12;
    const sandCuFt = area / 12;
    const edge = openSides > 0 ? openSides : perim;
    const out: CalcResult[] = [
      { materialId: 'pav-pavers', qty: up(area * 1.07), why: `${Math.round(area)} sq ft, plus 7% for cuts` },
      { materialId: 'pav-base', qty: up((baseCuFt * 1.1) / 0.5), detail: '0.5 cu ft bags', why: `${Math.round(baseCuFt)} cu ft at ${base || 4} in. deep, plus 10% (bulk delivery is cheaper for big patios)` },
      { materialId: 'pav-sand', qty: up(sandCuFt / 0.5), detail: '0.5 cu ft bags', why: 'A 1 in. bed under the pavers' },
      { materialId: 'pav-poly', qty: up(area / 50), why: 'Roughly 50 sq ft per bag; check the bag for your joints' },
      { materialId: 'pav-fabric', qty: up((area * 1.1) / 150), detail: '3 x 50 ft rolls', why: 'Under the base, plus 10%' },
    ];
    if (edge > 0) out.push({ materialId: 'pav-edging', qty: up(edge / 8), detail: '8 ft pieces', why: `${Math.round(edge)} ft of edge` });
    return out;
  },
};

export const CALCULATORS: Calculator[] = [
  deck, fence, shed, gardenBed, tileFloor, paintRoom, vinylPlank, drywall,
  bathFan, leakyFaucet, sinkFaucet, reseedLawn, concreteRepair, concreteOverlay, screenDoor, dishwasher,
  frontDoor, newWindow, backsplashCaulk, gate, outletSwitch, ceilingFan, toilet, lightFixture,
  disposal, backsplashTile, regroutTub, baseboard, shelves, gutters, weatherstrip, pavers,
];

export const getCalculator = (templateId: string) => CALCULATORS.find((c) => c.templateId === templateId);

/** True when the user is describing the area with pieces (or the length with several runs). */
export const usesShape = (calc: Calculator, saved: Record<string, string> | undefined) =>
  !!calc.shape && saved?.__mode === (calc.shape.kind === 'area' ? 'pieces' : 'runs');

/**
 * Turns what the user typed into numbers, using each input's starting value when blank.
 * For shaped calculators it also sets __area and __edge (area) or __run (length), and
 * __shaped = 1 when those come from pieces or runs rather than the plain inputs.
 */
export function readInputs(calc: Calculator, saved: Record<string, string> | undefined) {
  const v: Record<string, number> = {};
  for (const input of calc.inputs) {
    const raw = saved?.[input.key] ?? input.start ?? '';
    v[input.key] = parseFloat(raw) || 0;
  }
  const shape = calc.shape;
  if (shape) {
    const shaped = usesShape(calc, saved);
    v.__shaped = shaped ? 1 : 0;
    if (shape.kind === 'area') {
      v.__area = shaped ? totalArea(parsePieces(saved?.__pieces)) : Math.max(0, shape.simple(v));
      v.__edge = shaped ? parseFloat(saved?.__edge ?? '') || 0 : shape.simpleEdge ? shape.simpleEdge(v) : 0;
    } else {
      v.__run = shaped ? totalRun(parseRuns(saved?.__runs)) : Math.max(0, shape.simple(v));
    }
  }
  return v;
}

/** The separate runs for a run calculator (one run when the plain input is used). */
export function readRuns(calc: Calculator, saved: Record<string, string> | undefined): number[] | undefined {
  if (calc.shape?.kind !== 'run') return undefined;
  if (usesShape(calc, saved)) return runNumbers(parseRuns(saved?.__runs));
  const one = readInputs(calc, saved).__run;
  return one > 0 ? [one] : [];
}
