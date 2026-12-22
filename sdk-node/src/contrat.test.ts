import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REQUIS_DOCUMENT, REQUIS_STRUCTURE } from './contrat.verif.js';

// Racine du paquet (le test s'exécute compilé depuis dist-test/).
const SDK_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contrat = readFileSync(path.join(SDK_ROOT, 'contrat', 'partner-api.openapi.yml'));
const REGENERER =
  'depuis sdk-node/ : npx -y openapi-typescript@7.13.0 contrat/partner-api.openapi.yml -o src/contrat.gen.ts, ' +
  "puis remettre l'en-tête de src/contrat.gen.ts avec la nouvelle empreinte";

test('les types générés viennent bien du contrat copié (sha256)', () => {
  const genere = readFileSync(path.join(SDK_ROOT, 'src', 'contrat.gen.ts'), 'utf8');
  const attendu = /^\/\/ sha256 du contrat : ([0-9a-f]{64})$/m.exec(genere)?.[1];
  const reel = createHash('sha256').update(contrat).digest('hex');
  assert.equal(attendu, reel, `le contrat a changé sans que les types soient régénérés. Lancez, ${REGENERER}.`);
});

// Le générateur ignore les extensions `x-required-*` : on les relit dans le contrat.
test('les champs obligatoires de chaque mode sont ceux du contrat', () => {
  const requis = (cle: string) =>
    new RegExp(`^\\s*${cle}: \\[([^\\]]*)\\]`, 'm')
      .exec(contrat.toString('utf8'))?.[1]
      ?.split(',')
      .map((champ) => champ.trim())
      .sort();
  assert.deepEqual(requis('x-required-structured'), [...REQUIS_STRUCTURE].sort());
  assert.deepEqual(requis('x-required-document'), [...REQUIS_DOCUMENT].sort());
});
