import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MALAXEURS,
  formatMalaxeurDisplay,
  getNextMalaxeurNumber,
  normalizeMalaxeursList,
  resolveConfiguredMalaxeurs,
} from '../src/lib/triturationWorkflow';

// 1. Default malaxeurs when not yet configured
const fallbackList = resolveConfiguredMalaxeurs(null);
assert.equal(fallbackList.length, 4);
assert.deepEqual(
  fallbackList.map((m) => m.number),
  [1, 2, 3, 4]
);

// 2. Preserves explicit saved list from settings_json.malaxeurs (including custom names & unsorted order)
const fromJson = resolveConfiguredMalaxeurs({
  settings_json: {
    malaxeurs: [
      { number: 5, name: 'Ligne Nord' },
      { number: 2, name: 'Malaxeur 2' },
      { number: 2, name: 'Duplicate should be ignored' },
      { number: 0, name: 'Invalid zero' },
      { number: -3, name: 'Invalid negative' },
      { number: 8, name: '' },
    ],
  },
});
assert.deepEqual(fromJson, [
  { number: 2, name: 'Malaxeur 2' },
  { number: 5, name: 'Ligne Nord' },
  { number: 8, name: 'Malaxeur 8' },
]);

// 3. Preserves explicit empty list []
const emptySaved = resolveConfiguredMalaxeurs({
  malaxeurs: [],
});
assert.deepEqual(emptySaved, []);

// 4. normalizeMalaxeursList accepts plain numbers or objects
assert.deepEqual(normalizeMalaxeursList([3, 1, '7']), [
  { number: 1, name: 'Malaxeur 1' },
  { number: 3, name: 'Malaxeur 3' },
  { number: 7, name: 'Malaxeur 7' },
]);

// 5. getNextMalaxeurNumber & formatMalaxeurDisplay
assert.equal(getNextMalaxeurNumber([]), 1);
assert.equal(getNextMalaxeurNumber(DEFAULT_MALAXEURS), 5);
assert.equal(getNextMalaxeurNumber(fromJson), 9);

assert.equal(formatMalaxeurDisplay(2, fromJson, 'fr'), 'Malaxeur N° 2');
assert.equal(formatMalaxeurDisplay(5, fromJson, 'fr'), 'N° 5 · Ligne Nord');
assert.equal(formatMalaxeurDisplay(null, fromJson, 'fr'), 'Non assigné');

// 6. UI contract verification: MalaxageModal uses clickable boxes, not manual number typing
const malaxageModalSrc = fs.readFileSync(
  path.resolve(process.cwd(), 'src/components/ProductionModule/MalaxageModal.tsx'),
  'utf8'
);
assert.ok(
  !/type="number"/.test(malaxageModalSrc),
  'MalaxageModal must not render a manual number input; operators must click malaxeur boxes'
);
assert.ok(
  malaxageModalSrc.includes('handleSelectMalaxeurBox'),
  'MalaxageModal must assign on direct malaxeur box click'
);

const settingsViewSrc = fs.readFileSync(
  path.resolve(process.cwd(), 'src/components/SettingsModule/SettingsView.tsx'),
  'utf8'
);
assert.ok(
  settingsViewSrc.includes("'MALAXEURS'") && settingsViewSrc.includes('handleAddMalaxeur'),
  'SettingsView must include the Malaxeurs configuration tab'
);

console.log('✅ Tous les tests configuration Malaxeurs (Paramètres + Boîtes cliquables Trituration) sont VALIDÉS.');
