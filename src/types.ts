// Shapes of the data the app saves on the phone.

export type Category =
  | 'Lumber & Framing'
  | 'Concrete & Base'
  | 'Hardware & Fasteners'
  | 'Surface & Finish'
  | 'Doors & Windows'
  | 'Fixtures & Appliances'
  | 'Electrical & Plumbing'
  | 'Garden & Soil'
  | 'Supplies & Tools'
  | 'Other';

export const CATEGORY_ORDER: Category[] = [
  'Lumber & Framing',
  'Concrete & Base',
  'Hardware & Fasteners',
  'Surface & Finish',
  'Doors & Windows',
  'Fixtures & Appliances',
  'Electrical & Plumbing',
  'Garden & Soil',
  'Supplies & Tools',
  'Other',
];

/** One material that a project template suggests. */
export interface TemplateMaterial {
  id: string;
  name: string;
  /** The picture shown on the card. */
  icon: string;
  /** How it's sold, e.g. "bags", "boards", "lb box". */
  unit: string;
  category: Category;
  /** A short tip to help work out how many to buy. */
  tip?: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  icon: string;
  description: string;
  /** Things worth measuring before the store trip. */
  suggestedMeasurements: string[];
  materials: TemplateMaterial[];
}

/** A material the user chose for one of their projects. */
export interface ProjectItem {
  /** Template material id, or a generated id for the user's own items. */
  key: string;
  name: string;
  icon: string;
  unit: string;
  category: Category;
  qty: string;
  /** Size, color or brand the user wants, e.g. "12 ft, pressure treated". */
  detail: string;
  inCart: boolean;
  custom: boolean;
}

export interface Measurement {
  id: string;
  label: string;
  value: string;
}

export interface Project {
  id: string;
  name: string;
  templateId: string;
  icon: string;
  /** Free text, e.g. "Spring 2027". */
  plannedFor: string;
  createdAt: number;
  updatedAt: number;
  items: ProjectItem[];
  measurements: Measurement[];
  notes: string;
  /** What the user typed into the project's calculator, by input key. */
  calcInputs?: Record<string, string>;
  /** When the user marked the project done (kept on the home list under Done). */
  doneAt?: number;
}
