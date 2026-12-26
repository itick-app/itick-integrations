/**
 * T0-8 (L8.12), côté kit : les textes du kit ne promettent rien qui n'existe pas.
 *
 * Sources lues comme texte : les `.md` de la racine et de `sdk-node/`, les exemples `.mjs` et `sdk-node/src/index.ts`
 * (chaînes et commentaires). `stripe-connector/` et `.github/` n'en sont pas.
 * Les `.md` et les exemples sont relevés sur le disque : un fichier neuf est lu sans toucher à cet essai.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** La racine du dépôt : le premier dossier parent qui contient `sdk-node/` (l'essai est joué depuis dist-test/). */
function racineDuDepot(): string {
  let dossier = path.dirname(fileURLToPath(import.meta.url));
  while (!existsSync(path.join(dossier, 'sdk-node'))) {
    const parent = path.dirname(dossier);
    assert.notEqual(parent, dossier, 'racine du dépôt introuvable');
    dossier = parent;
  }
  return dossier;
}

const RACINE = racineDuDepot();

/** Les fichiers d'un dossier (sans descendre) qui ont cette extension, en chemins relatifs à la racine. */
function fichiers(dossier: string, extension: string): string[] {
  return readdirSync(path.join(RACINE, dossier), { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(extension))
    .map((e) => path.posix.join(dossier, e.name));
}

const SOURCES = [
  ...fichiers('.', '.md'),
  ...fichiers('sdk-node', '.md'),
  ...fichiers('sdk-node/exemple', '.mjs'),
  'sdk-node/src/index.ts',
].map((nom) => ({ nom, texte: readFileSync(path.join(RACINE, nom), 'utf8') }));

/** Le kit sert les caisses, à qui la gratuité est promise. Seuls les fichiers qui en parlent figurent ici. */
const FICHIERS_OU_LA_GRATUITE_EST_PERMISE = [
  'README.md', // page d'accueil : l'intégration est gratuite pour les éditeurs de logiciels de caisse
  'CHANGELOG.md', // note que la page d'accueil dit cette gratuité
  'PUBLICATION.md', // liste de publication : options gratuites de GitHub, et gratuité de l'intégration
];

/** Les fichiers qui doivent être lus : sans eux, les règles passeraient à vide. */
const FICHIERS_ATTENDUS = [
  'README.md',
  'CHANGELOG.md',
  'PUBLICATION.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'sdk-node/README.md',
  'sdk-node/exemple/depose-un-ticket.mjs',
  'sdk-node/src/index.ts',
];

/** Les mots retirés des textes (aucune forme). Le nom « certificat » (le document d'horodatage) n'en est pas une. */
const MOT_RETIRE = /certifi(?!cat(?!ion))/i;

/** Seule exception : le contributeur certifie son droit de soumettre du code. La phrase ne parle pas d'ITICK. */
const EXCEPTION_VOUS_CERTIFIEZ = { nom: 'CONTRIBUTING.md', phrase: 'vous certifiez avoir le droit de la soumettre' };

/** Adresses hors example.com et itick.fr déjà présentes et acceptées (début d'adresse, puis la raison). */
const EXCEPTIONS_CONNUES = [
  'https://github.com/itick-app/itick-integrations', // le dépôt du kit : clonage et issues
  'http://localhost', // la seule `baseUrl` en clair tolérée par le SDK, pour le développement
];

/** Les lignes fautives, avec leur fichier : c'est ce que cite le message d'échec. */
function fautes(motif: RegExp, sources = SOURCES): string[] {
  return sources.flatMap(({ nom, texte }) =>
    texte
      .split('\n')
      .filter((ligne) => motif.test(ligne))
      .map((ligne) => `${nom} : ${ligne.trim()}`),
  );
}

function aucune(liste: string[], regle: string): void {
  assert.deepEqual(liste, [], `${regle}\n${liste.join('\n')}`);
}

function luhn(chiffres: string): boolean {
  const somme = [...chiffres].reverse().reduce((total, c, i) => {
    const n = Number(c) * (i % 2 === 0 ? 1 : 2);
    return total + (n > 9 ? n - 9 : n);
  }, 0);
  return somme % 10 === 0;
}

test('rien ne promet : toutes les sources sont lues', () => {
  const noms = SOURCES.map((s) => s.nom);
  for (const attendu of FICHIERS_ATTENDUS) {
    assert.ok(noms.includes(attendu), `${attendu} n'est pas lu`);
  }
  for (const { nom, texte } of SOURCES) assert.ok(texte.length > 200, `${nom} vide`);
});

test('rien ne promet : aucun montant', () => {
  aucune(fautes(/\d(?:\s|[.,]\d|\d)*(?:€|euros?\b|EUR\b)/i), 'Montant écrit dans un texte :');
});

test('rien ne promet : aucune gratuité hors des textes des caisses', () => {
  const ailleurs = SOURCES.filter((s) => !FICHIERS_OU_LA_GRATUITE_EST_PERMISE.includes(s.nom));
  aucune(fautes(/gratuit|aucuns? frais|sans frais|ne coûte rien/i, ailleurs), 'Gratuité promise hors des caisses :');
});

test('rien ne promet : jamais « infalsifiable »', () => {
  aucune(fautes(/infalsifi/i), '« Infalsifiable » écrit dans un texte :');
});

test('rien ne promet : « plateforme agréée » seulement dans une phrase niée', () => {
  const niee = /(?:\bne\s|\bn['’])[^.!?]*?\bpas\b[^.!?]*?plateformes? agréées?/gi;
  // Une phrase par ligne : un retour à la ligne du Markdown ne coupe ni la négation ni l'expression.
  const phrases = SOURCES.map(({ nom, texte }) => ({
    nom,
    texte: texte
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?]) /)
      .map((phrase) => phrase.replace(niee, '(nié)'))
      .join('\n'),
  }));
  aucune(fautes(/plateformes? agréées?/i, phrases), '« Plateforme agréée » affirmé :');
});

test('rien ne promet : aucun mot retiré', () => {
  const sources = SOURCES.map(({ nom, texte }) => ({
    nom,
    texte: nom === EXCEPTION_VOUS_CERTIFIEZ.nom ? texte.replace(EXCEPTION_VOUS_CERTIFIEZ.phrase, '') : texte,
  }));
  aucune(fautes(MOT_RETIRE, sources), 'Mot retiré :');
});

test('rien ne promet : aucune adresse hors des domaines réservés (example.com, itick.fr)', () => {
  // Une URL http(s), quel que soit son hôte, ou un e-mail.
  const motif = /https?:\/\/(?:[^\s/@'"`]*@)?(\[[0-9a-f:.]+\]|[\w.-]+)[\w./-]*|[\w.%+-]+@([\w-]+(?:\.[\w-]+)+)/gi;
  const adresses = SOURCES.flatMap(({ nom, texte }) =>
    texte.split('\n').flatMap((ligne) =>
      [...ligne.matchAll(motif)].map((m) => ({
        nom,
        ligne: ligne.trim(),
        adresse: m[0],
        domaine: (m[1] ?? m[2] ?? '').toLowerCase().replace(/\.+$/, ''),
      })),
    ),
  );
  assert.ok(adresses.length > 0, 'aucune adresse relevée : le motif ne lit plus rien');
  const hors = adresses.filter(
    ({ adresse, domaine }) =>
      !/(^|\.)(example\.com|itick\.fr)$/.test(domaine) &&
      !EXCEPTIONS_CONNUES.some((debut) => adresse === debut || adresse.startsWith(`${debut}/`) || adresse === `${debut}.git`),
  );
  aucune(
    hors.map((h) => `${h.nom} : ${h.adresse} dans « ${h.ligne} »`),
    'Adresse hors des domaines réservés :',
  );
});

test('rien ne promet : aucun SIRET ni SIREN faux', () => {
  const numeros = SOURCES.flatMap(({ nom, texte }) =>
    texte.split('\n').flatMap((ligne) =>
      [...ligne.matchAll(/(?<![0-9a-f])(\d{14}|\d{9})(?![0-9a-f])/gi)].map((m) => ({
        nom,
        ligne: ligne.trim(),
        numero: m[1]!,
      })),
    ),
  );
  assert.ok(numeros.length > 0, 'aucun numéro relevé : le motif ne lit plus rien');
  aucune(
    numeros.filter((n) => !luhn(n.numero)).map((n) => `${n.nom} : ${n.numero} dans « ${n.ligne} »`),
    'SIRET ou SIREN à la clé fausse :',
  );
});

test.todo('rien ne promet : chaque opération, champ, en-tête et code cité existe au contrat (attend le contrat de T0-1)');
