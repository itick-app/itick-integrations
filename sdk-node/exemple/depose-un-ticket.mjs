// Dépose un ticket d'essai chez ITICK, puis le rejoue comme le ferait une
// caisse restée sans réponse.
//
//   ITICK_API_KEY=itick_sandbox_… node depose-un-ticket.mjs
//
// Cet exemple n'accepte qu'une clé d'essai : il ne dépose jamais en réel.
import { ItickClient, ItickIngestError } from '@itick/ingest';

const apiKey = (process.env.ITICK_API_KEY ?? '').trim();
if (!apiKey.startsWith('itick_sandbox_')) {
  // On n'affiche jamais la valeur lue : c'est peut-être une clé réelle.
  console.error(
    "Il faut une clé d'essai : posez ITICK_API_KEY avec une clé qui commence par itick_sandbox_.\n" +
      "Cet exemple s'arrête sans rien envoyer.",
  );
  process.exit(1);
}

/** Un tout petit PDF d'une page, fabriqué en mémoire et rendu en base64. */
function petitPdfEnBase64() {
  const dessin = "BT /F1 12 Tf 20 100 Td (Ticket d'essai) Tj ET";
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] ' +
      '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${dessin.length} >>\nstream\n${dessin}\nendstream`,
  ];

  // Le texte est en ASCII seul : une longueur en caractères vaut une longueur en octets.
  let pdf = '%PDF-1.4\n';
  const positions = objets.map((objet, i) => {
    const position = pdf.length;
    pdf += `${i + 1} 0 obj\n${objet}\nendobj\n`;
    return position;
  });
  const debutXref = pdf.length;
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  for (const position of positions) {
    pdf += `${String(position).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${debutXref}\n%%EOF\n`;

  return Buffer.from(pdf, 'ascii').toString('base64');
}

// Le ticket, en mode structuré : ce sont ces données qui font le reçu.
// Le PDF est joint comme document original.
const ticket = {
  date: new Date().toISOString(),
  merchantSiret: '73282932000074', // SIRET d'exemple
  merchantName: "Commerce d'exemple",
  merchantEmail: 'caisse@example.com',
  merchantPhone: '+33100000000',
  items: [
    { name: 'Expresso', quantity: 2, unitPriceHt: 1.5, vatRate: 10 },
    { name: 'Croissant', quantity: 1, unitPriceHt: 1.2, vatRate: 5.5 },
  ],
  externalId: `exemple-${Date.now()}`, // votre numéro de ticket, unique
  documentPdf: petitPdfEnBase64(),
};

// La clé d'idempotence se déduit de `externalId`, que la caisse garde avec le
// ticket : après un redémarrage, on la retrouve à l'identique.
const options = { idempotencyKey: `ticket-${ticket.externalId}` };

// L'étape en cours, pour dire laquelle a échoué.
let etape = 'dépôt';
let recu;

try {
  const client = new ItickClient({ apiKey });

  recu = await client.pushReceipt(ticket, options);
  console.log('Ticket déposé.');
  console.log('  receiptId     :', recu.receiptId);
  console.log('  invoiceNumber :', recu.invoiceNumber);
  console.log('  totals        :', recu.totals);

  // Sans réponse (coupure, panne), une caisse renvoie LE MÊME ticket avec la
  // même clé d'idempotence : elle obtient le même reçu, pas un doublon.
  etape = 'rejeu';
  const rejoue = await client.pushReceipt(ticket, options);
  if (rejoue.receiptId !== recu.receiptId) {
    console.error('Au rejeu, le reçu rendu est différent :', rejoue.receiptId);
    process.exitCode = 1;
  } else {
    console.log('Rejeu du même ticket : même reçu (receiptId', `${rejoue.receiptId}).`);
  }
} catch (erreur) {
  if (erreur instanceof ItickIngestError) {
    console.error(`ITICK a refusé le ticket à l'étape « ${etape} ».`);
    console.error('  status  :', erreur.status);
    console.error('  code    :', erreur.code);
    console.error('  message :', erreur.message);
    if (erreur.details) console.error('  details :', erreur.details);
  } else {
    // Réseau coupé ou délai dépassé, même après les nouvelles tentatives.
    console.error(`L'envoi a échoué à l'étape « ${etape} » :`, erreur.message);
  }
  if (etape === 'rejeu') {
    console.error('Le dépôt, lui, a réussi (receiptId', `${recu.receiptId}).`);
  }
  process.exitCode = 1;
}
