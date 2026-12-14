// The point of the patch, as a test: the same file, the same extractor, with and without it.
//
//   npm install && npm test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
const worker = path.join(here, '..', 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
if (!fs.existsSync(worker)) {
  console.error('pdfjs-dist is not installed: npm install pdfjs-dist@4.10.38');
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pdfjs-text-fix-'));
const patched = path.join(tmp, 'patched.worker.mjs');
execFileSync(process.execPath, [path.join(here, '..', 'apply.mjs'), worker, patched], { stdio: 'inherit' });

const run = (w) => {
  const out = execFileSync(process.execPath, [path.join(here, 'extract.mjs'), w], { encoding: 'utf8' });
  const line = out.split('\n').find(l => l.startsWith('RESULT '));
  if (!line) throw new Error(`extract.mjs printed no result line:\n${out}`);
  return JSON.parse(line.slice('RESULT '.length));
};

const before = run(worker);
const after = run(patched);

const show = (label, r) => console.log(
  `${label.padEnd(10)} standalone waws ${String(r.standaloneWaws).padStart(2)}   characters ${String(r.characters).padStart(3)}   summary keeps its waws ${r.keepsSummaryWaws}`
);
show('upstream', before);
show('patched', after);

const ok = before.standaloneWaws === 0 && !before.keepsSummaryWaws && after.standaloneWaws === 6 && after.keepsSummaryWaws;
if (!ok) {
  console.error('\nthe numbers are not the ones this fix was measured with (0 -> 6 standalone waws on this fixture)');
  process.exit(1);
}
console.log('\nok: the patch recovers the letters, and the unpatched worker loses them');
