import { MATERIAL_IMAGES } from '../src/data/materialImages';
import { PROJECT_IMAGES } from '../src/data/projectImages';
import { TEMPLATES } from '../src/data/templates';

test('every template material has a picture', () => {
  const missing = TEMPLATES.flatMap((t) => t.materials)
    .map((m) => m.id)
    .filter((id) => !MATERIAL_IMAGES[id]);
  expect(missing).toEqual([]);
});

test('material ids are unique across projects', () => {
  const ids = TEMPLATES.flatMap((t) => t.materials).map((m) => m.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test('every project type has a picture', () => {
  expect(TEMPLATES.filter((t) => !PROJECT_IMAGES[t.id]).map((t) => t.id)).toEqual([]);
});
