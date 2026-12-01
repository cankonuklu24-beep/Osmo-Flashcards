# VocabArena

VocabArena is a spaced-repetition vocabulary learning web application combining multiple-choice flashcards, FSRS memory scheduling (`ts-fsrs`), daily goals and streaks, leagues, shared decks, and local profile challenges across **Spanish ↔ English** and **English ↔ Turkish** (`A0`, `A1`, `A2`, `B1`, `B2`, `C1`, `C2`, `C3`), with bilingual **English / Turkish** UI and **Light / Dark** themes.

---

## 1. Zero-Cost & Zero-Credential Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4 (`npm run build` outputs pure static files in `dist/`).
- **Persistence:** Runs 100% locally in your browser using `localStorage` and `IndexedDB`, plus pre-split static JSON shards in `/public/data/spanish/`.
- **Server-Side Dataset Fetch:** Node/Express server (`server.ts`) + CLI script (`scripts/fetch_github_spanish.ts`) fetch public GitHub Spanish vocabulary datasets via standard server-side `fetch()`, preserve the raw original files under `data/github/`, and prepare normalized JSON corpora under `data/processed/`.
- **No Environment Variables Required:** No database, authentication provider, cloud storage, or API keys are required to build or run VocabArena.

---

## 2. Public Spanish Vocabulary Datasets (GitHub Server-Side Fetch)

Original dataset files are downloaded directly from GitHub via server-side `fetch()`, preserved verbatim in `data/github/`, and processed into normalized VocabArena entries in `data/processed/`:

- **`doozan/spanish_data`** (`CC-BY-SA-3.0` / `CC-BY-SA-4.0`, derived from Wiktionary + HermitDave `FrequencyWords`)
  - Preserved originals: `data/github/doozan-spanish-data/{README.md, LICENSE, frequency.csv, es_merged_50k.txt, es-en.data}`
  - Prepared output: `data/processed/doozan_spanish_prepared.json`
- **`GreenAnts/Spanish-Vocabulary`** (`Word_Lists/*.JSON`)
  - Preserved originals: `data/github/greenants-spanish-vocabulary/{README.md, Word_Lists/*.JSON}`
  - Prepared output: `data/processed/greenants_spanish_prepared.json`

To refresh or re-download from GitHub via CLI:
```bash
npm run fetch:spanish
```
Or via the running server (`POST /api/datasets/github-spanish/sync`, `GET /api/datasets/github-spanish`).

---

## 3. Vocabulary Dataset Format & A0–C3 Splitting

VocabArena ships with `data/vocab_starter.json` (`CC0-1.0` starter corpus covering `A0`–`C3` for `es↔en` and `en↔tr`), templates in `data/vocab_template.csv` and `data/vocab_template.json`, and pre-partitioned Spanish `A0`–`C3` JSON shards in `public/data/spanish/`.

**CSV Columns:**
```csv
language,canonical_word,part_of_speech,gender,article,cefr_level,semantic_domain,sense_index,definition_note,example_sentence,target_language,translation_text,example_translation
```

**Splitting a Spanish Frequency CSV (`A0`–`C3`):**
- In-app: Open the **Languages → Spanish** tab and upload any CSV with columns `Level,Spanish,English,Type,Frequency rank,Source` (stored locally in `IndexedDB`).
- Static shards (CLI):
  ```bash
  npm run split:spanish -- path/to/spanish-15k.csv
  ```
  Generates `public/data/spanish/manifest.json`, `a0.json`–`c3.json`, and `spanish_a0_c3_all.json`.

---

## 4. Local Development, Build & Tests

```bash
npm install
npm run dev           # Start Express + Vite dev server on port 3000
npm run fetch:spanish # Download & prepare public Spanish datasets from GitHub
npm run lint          # TypeScript type-check
npm test              # Run Vitest unit tests
npm run build         # Build production static bundle in dist/
npm start             # Serve production build via Node on port 3000
```
