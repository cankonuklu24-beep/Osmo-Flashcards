import { downloadAndPrepareGithubSpanishDatasets } from '../server/githubSpanishDataset.ts';

async function main() {
  console.log('Fetching public Spanish vocabulary datasets directly from GitHub...');
  const summary = await downloadAndPrepareGithubSpanishDatasets(process.cwd());
  console.log(`Preserved ${summary.preservedFiles.length} original files in data/github/`);
  console.log(
    `Prepared ${summary.datasets.doozanCount} entries from doozan/spanish_data and ${summary.datasets.greenantsCount} entries from GreenAnts/Spanish-Vocabulary in data/processed/`,
  );
  console.log('A0–C3 prepared distribution (doozan):', summary.levelCounts);
}

main().catch((err) => {
  console.error('Failed to fetch GitHub Spanish datasets:', err);
  process.exit(1);
});
