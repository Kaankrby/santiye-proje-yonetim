import assert from 'node:assert/strict';
import { parseReportFile } from '../lib/plan-import.ts';

const header =
  'RaporKodu;DonemBaslangic;DonemBitis;RaporTarihi;KayitTipi;GenelNot;IlerlemeNotu;EkipNotu;ISGKaliteNotu;KaynakBelge';
const csv = (rows) =>
  new File(['\uFEFF' + header + '\r\n' + rows.join('\r\n')], 'reports.csv');
const hasErrors = (result) =>
  result.issues.some((issue) => issue.severity === 'error');
const good = await parseReportFile(
  csv([
    'R1;01.09.2026;05.09.2026;05.09.2026;Haftalık;genel;ilerleme;ekip;kalite;kaynak',
  ]),
);
assert.equal(hasErrors(good), false);
assert.equal(good.reports[0].periodStart, '2026-09-01');
assert.equal(good.reports[0].sourceDocument, 'kaynak');
for (const file of [
  new File(['RaporKodu;DonemBaslangic\nR1;2026-09-01'], 'reports.csv'),
  csv(['R1;2026-99-01;2026-09-05']),
  csv(['R1;2026-09-06;2026-09-05']),
  csv(['R1;2026-09-01;2026-09-02', 'R1;2026-09-03;2026-09-04']),
  csv(['R1;2026-09-01;2026-09-02;;;"unclosed']),
  csv([]),
  new File(['x'], 'reports.json'),
  new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'reports.csv'),
  csv(
    Array.from(
      { length: 501 },
      (_, index) => `R${index};2026-09-01;2026-09-02`,
    ),
  ),
  csv([`R1;2026-09-01;2026-09-02;;;${'a'.repeat(10001)}`]),
])
  assert.equal(hasErrors(await parseReportFile(file)), true);
const multiline = await parseReportFile(
  csv(['R2;2026-09-01;2026-09-02;;;"line one\nline two; quoted ""note"""']),
);
assert.equal(hasErrors(multiline), false);
assert.equal(
  multiline.reports[0].generalNote,
  'line one\nline two; quoted "note"',
);
const limit = await parseReportFile(
  csv(
    Array.from(
      { length: 500 },
      (_, index) => `R${index};2026-09-01;2026-09-02`,
    ),
  ),
);
assert.equal(hasErrors(limit), false);
assert.equal(limit.reports.length, 500);
console.log('Report import: 13 targeted cases passed; no live data written.');
