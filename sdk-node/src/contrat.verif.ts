/**
 * Preuves, à la compilation, que les types du kit (index.ts) suivent le contrat
 * (contrat.gen.ts). Rien ici ne sert à l'exécution : si une assertion tombe,
 * `tsc` refuse, et le message donne le champ en cause.
 *
 * Les écarts voulus sont écrits en toutes lettres : un champ de plus, d'un côté
 * ou de l'autre, fait aussi tomber la compilation.
 */
import type { components, operations } from './contrat.gen.js';
import type {
  Address,
  BatchItemCreated,
  BatchItemError,
  BatchItemResult,
  BatchResult,
  DocumentExtraction,
  DocumentReceipt,
  ItickErrorBody,
  PaymentMethod,
  PushResult,
  ReceiptItem,
  ReceiptTotals,
  StructuredReceipt,
  VatBreakdownLine,
} from './index.js';

/**
 * Champs obligatoires de chaque mode. Le contrat les écrit en `x-required-*`, que
 * le générateur ignore : contrat.test.ts compare ces listes au contrat.
 */
export const REQUIS_STRUCTURE = [
  'date',
  'merchantSiret',
  'merchantName',
  'merchantEmail',
  'merchantPhone',
  'items',
] as const;
export const REQUIS_DOCUMENT = ['documentPdf'] as const;

// -- Outils ------------------------------------------------------------------

type Assert<T extends true> = T;
type Egal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Aucun<T> = Egal<T, never>;

/** Ce que le serveur reçoit : une `Date` part en chaîne ISO. */
type EnJson<T> = T extends Date
  ? string
  : T extends (infer E)[]
    ? EnJson<E>[]
    : T extends object
      ? { [K in keyof T]: EnJson<T[K]> }
      : T;

/** Champs obligatoires d'un type. */
type Requis<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? never : K }[keyof T];
/** Champs de A que B n'a pas. */
type EnPlus<A, B> = Exclude<keyof A, keyof B>;
/** Champs communs où la valeur du kit, une fois envoyée, sort de ce que dit le contrat. */
type HorsContrat<Kit, Contrat> = {
  [P in keyof Kit & keyof Contrat]-?: Exclude<EnJson<Kit[P]>, undefined> extends Exclude<Contrat[P], undefined>
    ? never
    : P;
}[keyof Kit & keyof Contrat];
/** Champs communs où le contrat permet une valeur que le type du kit refuse. */
type TropEtroits<Kit, Contrat> = {
  [P in keyof Kit & keyof Contrat]-?: Exclude<Contrat[P], undefined> extends Exclude<Kit[P], undefined> ? never : P;
}[keyof Kit & keyof Contrat];

type Schemas = components['schemas'];

// -- Envoi -------------------------------------------------------------------

type Demande = Schemas['PushReceiptRequest'];

export type MoyensDePaiementSontCeuxDuContrat = Assert<Egal<PaymentMethod, NonNullable<Demande['paymentMethod']>>>;

export type AdresseALesChampsDuContrat = Assert<Egal<keyof Address, keyof Schemas['PushAddress']>>;
export type AdresseResteDansLeContrat = Assert<Aucun<HorsContrat<Address, Schemas['PushAddress']>>>;
export type AdresseAccepteToutLeContrat = Assert<Aucun<TropEtroits<Address, Schemas['PushAddress']>>>;
export type AdresseRienDObligatoire = Assert<Egal<Requis<Address>, Requis<Schemas['PushAddress']>>>;

export type LigneALesChampsDuContrat = Assert<Egal<keyof ReceiptItem, keyof Schemas['PushReceiptItem']>>;
export type LigneResteDansLeContrat = Assert<Aucun<HorsContrat<ReceiptItem, Schemas['PushReceiptItem']>>>;
export type LigneAccepteToutLeContrat = Assert<Aucun<TropEtroits<ReceiptItem, Schemas['PushReceiptItem']>>>;
export type LigneMemesObligatoires = Assert<Egal<Requis<ReceiptItem>, Requis<Schemas['PushReceiptItem']>>>;

export type StructureNInventeAucunChamp = Assert<Aucun<EnPlus<StructuredReceipt, Demande>>>;
/** Voulu : `totalTtc` est ignoré en mode structuré (totaux recalculés depuis `items`). */
export type StructureOffreToutSauf = Assert<Egal<EnPlus<Demande, StructuredReceipt>, 'totalTtc'>>;
export type StructureResteDansLeContrat = Assert<Aucun<HorsContrat<StructuredReceipt, Demande>>>;
export type StructureAccepteToutLeContrat = Assert<Aucun<TropEtroits<StructuredReceipt, Demande>>>;
export type StructureExigeCeQueLeContratExige = Assert<
  Egal<Requis<StructuredReceipt>, (typeof REQUIS_STRUCTURE)[number]>
>;

export type DocumentNInventeAucunChamp = Assert<Aucun<EnPlus<DocumentReceipt, Demande>>>;
/**
 * Voulu : en mode document, le serveur ne transmet comme indices que
 * `merchantName`, `date` et `totalTtc`. Le contrat cite aussi `merchantSiret`,
 * `merchantEmail` et `merchantPhone` comme indices, mais le serveur ne les lit
 * pas en mode document : le contrat se trompe, le kit ne les propose pas. Le
 * reste relève du mode structuré (`items` est déclaré `never`).
 */
export type DocumentOffreToutSauf = Assert<
  Egal<
    EnPlus<Demande, DocumentReceipt>,
    | 'merchantSiret'
    | 'merchantEmail'
    | 'merchantPhone'
    | 'paymentMethod'
    | 'merchantLogo'
    | 'merchantVatNumber'
    | 'merchantAddress'
    | 'merchantNafCode'
    | 'merchantLegalForm'
    | 'buyerName'
    | 'buyerSiret'
    | 'buyerVatNumber'
    | 'buyerAddress'
    | 'sellerVatNumber'
    | 'sellerAddress'
    | 'deliveryDate'
    | 'dueDate'
    | 'paymentAccountIban'
    | 'paymentAccountBic'
    | 'purchaseOrderRef'
    | 'contractRef'
    | 'documentTypeCode'
    | 'taxCategoryCode'
    | 'taxExemptionReason'
    | 'paymentTerms'
  >
>;
export type DocumentResteDansLeContrat = Assert<Aucun<HorsContrat<DocumentReceipt, Demande>>>;
/** `items` mis à part : sa présence bascule en mode structuré. */
export type DocumentAccepteToutLeContrat = Assert<Egal<TropEtroits<DocumentReceipt, Demande>, 'items'>>;
export type DocumentExigeCeQueLeContratExige = Assert<
  Egal<Requis<DocumentReceipt>, (typeof REQUIS_DOCUMENT)[number]>
>;

// -- Réponse unitaire --------------------------------------------------------

type Reponse = Schemas['PushReceiptResult'];
type Totaux = NonNullable<Reponse['totals']>;
type LigneTva = NonNullable<Totaux['vatBreakdown']>[number];
type Lecture = NonNullable<Reponse['extraction']>;

export type ResultatALesChampsDuContrat = Assert<Egal<keyof PushResult, keyof Reponse>>;
/** `totals` est prouvé à part, ci-dessous. */
export type ResultatAccepteToutLeContrat = Assert<Egal<TropEtroits<PushResult, Reponse>, 'totals'>>;
export type ResultatResteDansLeContrat = Assert<Aucun<HorsContrat<PushResult, Reponse>>>;
/**
 * Voulu : le contrat ne déclare aucun champ obligatoire dans la réponse ; le kit
 * promet ces trois-là, et le client refuse une réponse sans `receiptId`.
 */
export type ResultatPromet = Assert<Egal<Requis<PushResult>, 'receiptId' | 'invoiceNumber' | 'matched'>>;

/** Voulu aussi pour les totaux : présents, ils sont promis complets. */
export type TotauxOntLesChampsDuContrat = Assert<Egal<keyof ReceiptTotals, keyof Totaux>>;
export type TotauxAcceptentLeContrat = Assert<Egal<TropEtroits<ReceiptTotals, Totaux>, 'vatBreakdown'>>;
export type TotauxRestentDansLeContrat = Assert<Aucun<HorsContrat<ReceiptTotals, Totaux>>>;
export type LigneTvaALesChampsDuContrat = Assert<Egal<keyof VatBreakdownLine, keyof LigneTva>>;
export type LigneTvaAccepteLeContrat = Assert<Aucun<TropEtroits<VatBreakdownLine, LigneTva>>>;
export type LigneTvaResteDansLeContrat = Assert<Aucun<HorsContrat<VatBreakdownLine, LigneTva>>>;

export type LectureALesChampsDuContrat = Assert<Egal<keyof DocumentExtraction, keyof Lecture>>;
export type LectureAccepteLeContrat = Assert<Aucun<TropEtroits<DocumentExtraction, Lecture>>>;
export type LectureResteDansLeContrat = Assert<Aucun<HorsContrat<DocumentExtraction, Lecture>>>;

// -- Lot ---------------------------------------------------------------------

type Lot = Schemas['PushBatchResult'];
type ItemContrat = NonNullable<Lot['results']>[number];
type ChampsDesItems = keyof BatchItemCreated | keyof BatchItemError;

/** Voulu : `httpStatus` est ajouté par le kit (statut 200 ou 207 de la réponse). */
export type LotALesChampsDuContrat = Assert<Egal<Exclude<keyof BatchResult, 'httpStatus'>, keyof Lot>>;
/** `results` est prouvé item par item, ci-dessous. */
export type LotAccepteLeContrat = Assert<Egal<TropEtroits<BatchResult, Lot>, 'results'>>;
export type LotCompteursDansLeContrat = Assert<Aucun<Exclude<HorsContrat<BatchResult, Lot>, 'results'>>>;

export type ItemsCouvrentLeContrat = Assert<Aucun<Exclude<keyof ItemContrat, ChampsDesItems>>>;
/**
 * Voulu : le schéma du lot ne décrit pas ces champs d'item ; le kit les garde,
 * facultatifs (`details`, `existingReceiptId`, et ceux du mode document).
 */
export type ItemsAjoutentSeulement = Assert<
  Egal<
    Exclude<ChampsDesItems, keyof ItemContrat>,
    'mode' | 'matched' | 'extraction' | 'details' | 'existingReceiptId'
  >
>;
export type ItemsStatutsDuContrat = Assert<Egal<BatchItemResult['status'], NonNullable<ItemContrat['status']>>>;
/**
 * Voulu : le contrat permet `null` sur ces champs parce qu'un seul schéma décrit
 * les deux sortes d'items. Sur un item créé, le kit les promet remplis.
 */
type ItemCreeContrat = { [K in keyof ItemContrat]: NonNullable<ItemContrat[K]> };
export type ItemCreeAccepteLeContrat = Assert<
  Egal<TropEtroits<BatchItemCreated, ItemCreeContrat>, 'status'>
>;
export type ItemCreeResteDansLeContrat = Assert<Aucun<HorsContrat<BatchItemCreated, ItemContrat>>>;
/**
 * Voulu : sur un item en erreur, `error` et `message` sont toujours promis. Le
 * contrat permet `receiptId: null`, mais le serveur omet le champ et ne rend
 * jamais `null` : le kit garde `receiptId?: string`.
 */
export type ItemEnErreurAccepteLeContrat = Assert<
  Egal<TropEtroits<BatchItemError, ItemContrat>, 'status' | 'error' | 'message' | 'receiptId'>
>;
export type ItemEnErreurResteDansLeContrat = Assert<Aucun<HorsContrat<BatchItemError, ItemContrat>>>;

// -- Corps d'erreur ----------------------------------------------------------

/** `IngressError`, plus le `receiptId` que la réponse 422 ajoute (brouillon). */
type ErreurContrat = operations['pushReceipt']['responses'][422]['content']['application/json'];

export type LesDeuxSchemasDErreurSontIdentiques = Assert<Egal<Schemas['Error'], Schemas['IngressError']>>;
export type ErreurCouvreLeContrat = Assert<Aucun<EnPlus<ErreurContrat, ItickErrorBody>>>;
/** Voulu : `rawBody` est ajouté par le kit quand la réponse n'est pas du JSON. */
export type ErreurAjouteSeulement = Assert<Egal<EnPlus<ItickErrorBody, ErreurContrat>, 'rawBody'>>;
/** Voulu : le contrat permet `receiptId: null`, le serveur omet le champ et ne rend jamais `null`. */
export type ErreurAccepteLeContrat = Assert<Egal<TropEtroits<ItickErrorBody, ErreurContrat>, 'receiptId'>>;
/** Voulu : `details` reste `unknown`, plus large que le tableau du contrat. */
export type ErreurResteDansLeContrat = Assert<Egal<HorsContrat<ItickErrorBody, ErreurContrat>, 'details'>>;
/**
 * Voulu : le contrat exige `error`, `message`, `requestId` et `docUrl`, mais un
 * proxy ou une coupure peut répondre sans eux : le kit ne promet rien.
 */
export type ErreurNePrometRien = Assert<Aucun<Requis<ItickErrorBody>>>;
