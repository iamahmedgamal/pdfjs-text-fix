// Reads the fixture's first page with a given pdf.js worker and prints what the text layer holds.
//   node test/extract.mjs <path-to-worker.mjs>
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
pdfjs.GlobalWorkerOptions.workerSrc = path.resolve(process.argv[2]);
const data = new Uint8Array(fs.readFileSync(path.join(here, 'fixture-ar-waw.pdf')));
const doc = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise;
const content = await (await doc.getPage(1)).getTextContent();
const items = content.items.filter(i => typeof i.str === 'string' && i.str !== '');
const text = content.items.map(i => i.str || '').join(' ');
const result = {
  // The items arrive in the order the page draws them, and an empty run can sit between two words, so the test
  // tolerates the spacing and both drawing orders.
  keepsSummaryWaws: /C\+\+\s*\u0648\s+SQL\s+\u0648\s+CRM|CRM\s+\u0648\s+SQL\s+\u0648\s*C\+\+/.test(text),
  standaloneWaws: items.filter(i => i.str.trim() === '\u0648').length,
  characters: text.replace(/[\s\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').length,
  // The items arrive in the order the page draws them, which for a right-to-left line is the reverse of reading
  // order, so both orders count.
};
// pdf.js prints its own advice on stdout in Node, so the result carries a marker line.
console.log(`RESULT ${JSON.stringify(result)}`);
