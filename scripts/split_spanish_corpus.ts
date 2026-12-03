import fs from 'node:fs';
import path from 'node:path';
import { splitSpanishCsvByLevel } from '../src/lib/spanishCorpus';
import { CEFR_LEVELS } from '../src/lib/levels';
import type { CefrLevel } from '../src/types/vocab';

const LEVELS: CefrLevel[] = CEFR_LEVELS;

function main() {
  const inputArg = process.argv[2];
  if (!inputArg) {
    console.error('Usage: npm run split:spanish -- <path-to-spanish-csv>');
    process.exit(1);
  }

  const resolvedInput = path.resolve(process.cwd(), inputArg);
  if (!fs.existsSync(resolvedInput)) {
    console.error(`Input CSV not found: ${resolvedInput}`);
    process.exit(1);
  }

  const rawCsv = fs.readFileSync(resolvedInput, 'utf-8');
  const sourceName = path.basename(resolvedInput);
  const result = splitSpanishCsvByLevel(rawCsv, sourceName);

  const outDir = path.resolve(process.cwd(), 'public/data/spanish');
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(result.manifest, null, 2),
    'utf-8',
  );

  for (const lvl of LEVELS) {
    fs.writeFileSync(
      path.join(outDir, `${lvl.toLowerCase()}.json`),
      JSON.stringify(
        {
          level: lvl,
          count: result.byLevel[lvl].length,
          entries: result.byLevel[lvl],
        },
        // compact on purpose: the app downloads and reads these files on every first visit
      ),
      'utf-8',
    );
  }
  // (The all-in-one spanish_all.json is no longer written: nothing reads it and it doubled the download.)
  // After splitting, run scripts/fill_frequency_ranks.py so every word has a frequency rank.

  console.log(`Split ${result.entries.length} canonical Spanish lemmas into A1–C2 (${result.duplicatesSkipped} duplicates skipped):`);
  for (const lvl of LEVELS) {
    console.log(`  ${lvl}: ${result.byLevel[lvl].length} entries -> public/data/spanish/${lvl.toLowerCase()}.json`);
  }
}

main();
