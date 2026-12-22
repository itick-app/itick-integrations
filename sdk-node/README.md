# @itick/ingest

**Ce kit est facultatif** : tout ce qu'il fait se fait aussi par
[l'API seule](https://itick.fr/partenaires/documentation).

SDK Node pour **pousser des reçus vers ITICK**. ITICK reçoit vos tickets et
factures, les horodate (RFC3161, parfois en différé), les inscrit dans la piste
d'audit et les route vers le bon utilisateur final.

Zéro dépendance (`fetch` natif). TypeScript inclus : les types sont vérifiés
contre le contrat public (voir « Les types et le contrat »).

Documentation de référence : [guide d'intégration](https://itick.fr/partenaires/documentation) ·
[Swagger public](https://api.itick.fr/itick/partner/docs) ·
[contrat OpenAPI brut](https://api.itick.fr/itick/partner/docs/spec.yml).

## Prérequis

- Node.js 20 ou plus récent (la CI vérifie 20 et 22) ;
- git et npm ;
- une clé d'essai `itick_sandbox_…`, affichée une seule fois à l'écran, après
  la saisie du code reçu par e-mail à
  [l'inscription partenaire](https://itick.fr/partenaires/inscription) ;
- l'accès https à `api.itick.fr`.

## Installation

Le paquet n'est pas publié sur npm : installez-le depuis ce dépôt. `dist/` n'est
pas versionné, il faut donc le construire avant.

```bash
git clone https://github.com/itick-app/itick-integrations.git
cd itick-integrations/sdk-node
npm ci
npm run build
```

Puis, dans le projet de la caisse :

```bash
npm install /chemin/vers/itick-integrations/sdk-node
```

Cette commande crée un lien vers le clone : il doit rester en place et compilé.
Pour une copie à la place, lancez `npm pack` dans `sdk-node`, puis
`npm install` du fichier `.tgz` produit.

## Jouer l'exemple

[`exemple/depose-un-ticket.mjs`](exemple/depose-un-ticket.mjs) dépose un ticket
d'essai. Une fois le SDK construit (voir « Installation »), depuis le dossier
`itick-integrations` :

```bash
cd sdk-node/exemple
npm install
ITICK_API_KEY=itick_sandbox_… node depose-un-ticket.mjs
```

Il affiche `receiptId`, `invoiceNumber` et les totaux du reçu, puis renvoie le
même ticket avec la même clé d'idempotence et vérifie que le reçu rendu est le
même : c'est ce que doit faire une caisse restée sans réponse. En cas de refus, il
affiche le statut, le code et le message. Il refuse toute clé qui n'est pas une
clé d'essai, et le reçu d'essai n'arrive chez aucun client.

## Quickstart

Payload complet : les six champs requis du mode structuré sont tous présents.

```ts
import { ItickClient } from '@itick/ingest';

const itick = new ItickClient({ apiKey: process.env.ITICK_API_KEY! });

const externalId = '2026-08-29-0001'; // votre numéro de ticket

const result = await itick.pushReceipt(
  {
    date: new Date().toISOString(),
    merchantSiret: '73282932000074',
    merchantName: "Commerce d'exemple",
    merchantEmail: 'caisse@example.com',
    merchantPhone: '+33100000000',
    items: [{ name: 'Expresso', quantity: 2, unitPriceHt: 1.5, vatRate: 10 }],
    customerEmail: 'client@example.com',
    externalId,
  },
  // Même clé, même corps : gardez la date du ticket pour le renvoyer.
  { idempotencyKey: `ticket-${externalId}` },
);

console.log(result.receiptId, result.invoiceNumber, result.totals?.totalTtc);
```

Ce bloc est extrait tel quel par la suite de tests et passe `tsc --strict`.
La clé API est `itick_sandbox_…` pour l'essai (affichée une seule fois à
l'écran, après la saisie du code reçu par e-mail à l'inscription partenaire) et `itick_…` en production ; la sandbox n'a pas d'effet
comptable.

## Envoyez les données du ticket

Une caisse envoie directement les données de son ticket : c'est le mode
structuré du quickstart ci-dessus. ITICK ne lit pas le document joint : ce sont
les données que vous envoyez qui font le reçu (totaux et TVA calculés depuis vos
lignes). Ne comptez pas sur ITICK pour relire vos tickets. **Joignez toujours
le ticket en PDF ou en image** dans `documentPdf` : il est joint au reçu comme
document original, en plus des données, pas à leur place. Sans `items`, l'envoi
est un document seul (voir plus bas). L'API n'exige pas `documentPdf`, mais
ITICK le demande à chaque caisse. En mode structuré : en base64, 10 Mo décodés
au plus ; formats attendus : PDF, JPEG, PNG ou WebP ; un fichier que le stockage
ne reconnaît pas, ou ne peut pas ranger, n'est pas gardé, sans erreur : la
réponse reste 201.

## Champs requis

Le serveur détecte le mode d'après les champs envoyés (aucun champ « mode ») :

| Mode | Détection | Requis | Type SDK |
|---|---|---|---|
| **Structuré** (recommandé ; le mode d'une caisse) | `items` présent | `date`, `merchantSiret`, `merchantName`, `merchantEmail`, `merchantPhone`, `items` (≥ 1 ligne) | `StructuredReceipt` |
| **Document** (document seul, hors intégration de caisse) | `items` absent, `documentPdf` présent | `documentPdf` (base64 strict, 10 Mo décodés max) | `DocumentReceipt` |
| aucun des deux | — | → `400 MODE_REQUIRED` | — |

Un champ requis absent → `400 VALIDATION_ERROR` avec `details[]` (`field`,
`errors`) ; le SDK les expose sur `ItickIngestError.details`. Chaque ligne
(`ReceiptItem`) exige `name`, `quantity` (≥ 1), `unitPriceHt` (≥ 0), `vatRate`
(≥ 0). ITICK calcule totaux et TVA depuis `items` : aucun total à déclarer.

Champs facultatifs typés (voir la JSDoc de `StructuredReceipt`) :
`paymentMethod`, `operatorId`, `customerEmail` **ou** `customerPhone` (pas les
deux), `externalId`, `generateQr`, `documentPdf` (document original joint),
enrichissement commerçant (`merchantLogo`, `merchantVatNumber`,
`merchantAddress`, `merchantNafCode`, `merchantLegalForm`), et les champs
EN16931 (`buyerName`, `buyerSiret`, `buyerVatNumber`, `buyerAddress`,
`sellerVatNumber`, `sellerAddress`, `deliveryDate`, `dueDate`,
`paymentAccountIban`, `paymentAccountBic`, `purchaseOrderRef`, `contractRef`,
`documentTypeCode`, `taxCategoryCode`, `taxExemptionReason`, `paymentTerms` ;
par ligne : `description`, `discount`, `sku`, `unitOfMeasure`,
`taxCategoryCode`, `itemIdentifier`, `buyerItemIdentifier`).

Les dates acceptent une chaîne ISO 8601 ou un objet `Date`.

### Mode document (document seul, hors intégration de caisse)

Ce mode n'est pas une intégration de caisse, et ce n'est pas un choix égal au
mode structuré : ne comptez pas sur ITICK pour relire les tickets de votre
caisse, c'est à vous d'envoyer les données. L'API accepte aussi un document
seul, lu par OCR ; avec une clé sandbox la lecture est simulée : un essai avec un
document seul ne montre donc pas ce que l'OCR lirait de vos tickets.

```ts
import { readFileSync } from 'node:fs';

// depuis des octets bruts (le SDK encode en base64 pour vous)
await itick.pushDocument(readFileSync('ticket.pdf'), {
  customerEmail: 'client@example.com',
  totalTtc: 12.5, // indice OCR ; si le document est illisible, un brouillon minimal est créé
});

// ou directement avec un base64 que vous avez déjà
await itick.pushReceipt({ documentPdf: '<base64…>', customerEmail: 'client@example.com' });
```

Indices facultatifs en mode document : `merchantSiret`, `merchantName`,
`merchantEmail`, `merchantPhone`, `date`, `totalTtc`, `externalId`,
`generateQr`, `operatorId`. Document illisible → `422
DOCUMENT_UNREADABLE` (`receiptId` présent sur l'erreur si `totalTtc` a permis
un brouillon).

## Idempotence et déduplication

Deux mécanismes distincts, cumulables :

1. **`externalId` — LA clé recommandée.** Votre identifiant unique de
   ticket/facture : un second envoi du même `externalId` renvoie
   `409 DUPLICATE_RECEIPT_DETECTED` avec `existingReceiptId`. La portée dépend du
   mode. En **mode structuré**, la référence est jugée par compte éditeur, par
   commerce et par environnement : la même référence chez deux commerces d'un
   même compte est acceptée. En **mode document**, elle vaut pour tout le compte
   éditeur et l'environnement. Sa présence **désarme le filet heuristique** du
   serveur (« même commerçant, même montant, même jour ») : deux ventes
   distinctes au même montant le même jour passent. Sans `externalId`, ce filet
   s'applique. Fournissez-le toujours.
2. **En-tête `Idempotency-Key`** (`opts.idempotencyKey`, 256 caractères max).
   Le serveur rejoue la réponse à l'identique pendant 24 h pour la même clé et
   le même corps (`422 IDEMPOTENCY_KEY_REUSED` si le corps diffère ; `409
   IDEMPOTENCY_KEY_IN_PROGRESS` si la première requête est encore en cours — le
   SDK le rejoue lui-même, avec la même clé). Si vous n'en donnez pas, le SDK génère
   un UUID **par appel** : il couvre les retries du SDK, pas ceux de votre
   propre process. Pour survivre à un redémarrage, passez votre clé :

```ts
await itick.pushReceipt(receipt, { idempotencyKey: 'commande-123' });
```

## Batch et statuts par item

```ts
const batch = await itick.pushBatch([receiptA, receiptB /* … jusqu'à 100 */]);

console.log(batch.httpStatus); // 200 si tout est créé, 207 sinon
for (const r of batch.results) {
  if (r.status === 'created') console.log(r.index, r.receiptId, r.invoiceNumber);
  else console.log(r.index, r.error, r.message, r.details, r.existingReceiptId);
}
```

Chaque item passe la même logique que la route unitaire (dédup, horodatage,
piste d'audit, matching). Un item en erreur **n'interrompt pas** le lot et **ne fait pas
rejeter** `pushBatch` : lisez `results[i].status` (`'created'` | `'error'`) ;
un item en erreur porte `error`, `message`, et selon le code `details[]`
(`VALIDATION_ERROR`), `existingReceiptId` (`DUPLICATE_RECEIPT_DETECTED`) ou
`receiptId` (`DOCUMENT_UNREADABLE` avec brouillon). `pushBatch` ne rejette que
si l'**enveloppe** est refusée (`400` : `receipts` absent, vide ou > 100) ou
sur erreur transitoire après épuisement des retries. L'idempotence par item
passe par `externalId` ; l'en-tête `Idempotency-Key` couvre le lot entier.

## Retry

Par défaut, chaque appel fait jusqu'à **3 nouvelles tentatives** après un échec
**transitoire**, avec une attente de 500 ms, puis 2 s, puis 5 s — chacune
portant un **jitter de ±20 %**, pour que tous les intégrateurs ne réessaient pas
à la même seconde après un incident. Un en-tête `Retry-After` (429 ou 503)
prime sur cette attente, borné à 30 s.

Sont transitoires : une erreur réseau, un timeout, un `5xx`, un `429`, et le
`409 IDEMPOTENCY_KEY_IN_PROGRESS` — c'est précisément l'état que provoque le
retry du SDK quand la première tentative a dépassé le timeout pendant que le
serveur travaillait encore : le rejeu récupère la réponse au lieu de vous
rendre une erreur pour un reçu qui existe. Tout autre `4xx` est définitif
(`400`, `409` doublon, `422`), et une exception qui n'est pas une coupure
réseau (bug de programmation, `baseUrl` invalide, redirection refusée) est
relancée immédiatement plutôt que rejouée en pure perte.

Toutes les tentatives d'un même appel portent la **même `Idempotency-Key`** :
si la première a abouti côté serveur malgré le timeout, la suivante reçoit la
réponse rejouée, jamais un doublon. C'est ce qui rend le retry sûr.

```ts
new ItickClient({ apiKey: '…', retries: 0 }); // désactive le retry
```

## Ce que le kit garde : rien

Après ses nouvelles tentatives (3 par défaut, option `retries`), l'appel échoue
et le kit ne garde le ticket ni sur le disque ni en mémoire. **C'est la caisse
qui garde le corps du ticket tel quel** (même date, mêmes données) et le renvoie
à l'identique, avec la même clé d'idempotence, jusqu'à une réponse (une coupure,
un `5xx`, un `429` ou un `409 IDEMPOTENCY_KEY_IN_PROGRESS` n'en sont pas une :
rejouez).

- Dans les 24 h, ce rejeu rend la réponse d'origine (`201`).
- Si le serveur avait répondu `5xx` après avoir enregistré le ticket, ou après
  24 h, le rejeu rend `409 DUPLICATE_RECEIPT_DETECTED` avec
  `existingReceiptId` : le ticket est déjà reçu, ne le renvoyez plus.
- Un corps refait sous la même clé rend `422 IDEMPOTENCY_KEY_REUSED`.
- Un refus (`4xx`) est gardé 24 h sous sa clé : un ticket corrigé après un
  refus repart avec une nouvelle clé d'idempotence.

Posez toujours `externalId`.

## Gestion des erreurs

```ts
import { ItickIngestError } from '@itick/ingest';

try {
  await itick.pushReceipt(receipt);
} catch (e) {
  if (e instanceof ItickIngestError) {
    // e.code : MODE_REQUIRED | VALIDATION_ERROR | INVALID_CHANNEL | DUPLICATE_RECEIPT_DETECTED
    //          | DOCUMENT_UNREADABLE | DOCUMENT_PDF_TOO_LARGE | UNSUPPORTED_DOCUMENT_FORMAT …
    // Côté SDK : INVALID_RESPONSE (réponse hors contrat), NON_JSON_RESPONSE,
    // RESPONSE_TOO_LARGE.
    if (e.code === 'DUPLICATE_RECEIPT_DETECTED') {
      console.log('déjà reçu :', e.existingReceiptId);
    } else if (e.code === 'VALIDATION_ERROR') {
      console.error(e.details); // [{ field: 'merchantPhone', errors: [...] }]
    } else {
      console.error(e.status, e.code, e.message);
    }
  } else {
    // erreur réseau / timeout après épuisement des retries
    throw e;
  }
}
```

## Options du client

```ts
new ItickClient({
  apiKey: '…',
  baseUrl: 'https://api.itick.fr/itick', // défaut ; https OBLIGATOIRE
  timeoutMs: 30_000,                     // défaut, par tentative ; entier > 0
  retries: 3,                            // défaut ; 0 pour désactiver, 10 au plus
  // fetch: customFetch,                 // pour les tests / environnements custom
});
```

Une option invalide lève **à la construction**, pas au premier appel :
`baseUrl` non-`https` (seul `http://localhost`, `127.0.0.1` ou `::1` est toléré
en développement), `timeoutMs` nul ou négatif, `retries` hors bornes, `apiKey`
contenant un caractère intransmissible dans un en-tête HTTP.

## Ce que le SDK garantit sur votre clé API

- **Elle ne sort pas du client.** `console.log(client)`, `JSON.stringify(client)`,
  `util.inspect`, le spread et tout rapporteur d'erreurs qui sérialise son
  contexte n'affichent que `[redacted]`.
- **Elle n'apparaît dans aucun message d'erreur**, même partiellement : une clé
  mal formée est refusée sans que sa valeur soit reproduite.
- **Elle ne part qu'en `https`** et ne suit **aucune redirection**
  (`redirect: 'error'`) : ni la clé ni le corps du reçu (e-mail client, SIRET,
  montants) ne peuvent être expédiés vers un autre hôte.

## Ce que le SDK garantit sur la réponse

- Un `2xx` qui ne porte pas le champ pivot du contrat (`receiptId`, ou
  `results[]` pour un lot) lève `INVALID_RESPONSE` : un proxy d'entreprise ou un
  portail captif qui répond `200` + HTML ne peut pas vous faire croire que le
  reçu est créé.
- Le `timeoutMs` couvre **aussi la lecture du corps** (un serveur qui envoie les
  en-têtes puis se tait ne bloque pas l'appel), et le corps est borné à 1 Mo.
- Un corps non-JSON n'est **jamais** promu en message d'erreur : le message
  reste borné, et un extrait de 256 caractères est isolé sur
  `ItickIngestError.rawBody` — une page d'erreur d'infrastructure ne se déverse
  pas dans vos logs.

## Les types et le contrat

Une copie du contrat public est dans
[`contrat/partner-api.openapi.yml`](contrat/partner-api.openapi.yml). Ses types
sont générés dans `src/contrat.gen.ts` ; `src/contrat.verif.ts` vérifie à la
compilation que les types du kit les suivent, et y écrit les écarts voulus.

Après une mise à jour de la copie, régénérez depuis `sdk-node` :

```bash
npx -y openapi-typescript@7.13.0 contrat/partner-api.openapi.yml -o src/contrat.gen.ts
```

Remettez ensuite l'en-tête de `src/contrat.gen.ts` avec l'empreinte sha256 de la
copie : `src/contrat.test.ts` échoue tant qu'elle ne correspond pas.

## Développement

```bash
npm ci
npm run typecheck   # tsc strict
npm run build       # → dist/
npm test            # compile les tests puis node --test
```

## Référence API

Le contrat complet est public : schéma `PushReceiptRequest` de l'OpenAPI ITICK,
[Swagger](https://api.itick.fr/itick/partner/docs) ·
[spec brute](https://api.itick.fr/itick/partner/docs/spec.yml).

## Licence

MIT
