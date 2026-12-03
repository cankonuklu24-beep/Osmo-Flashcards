export type VocabLanguage = 'es' | 'en' | 'tr' | 'fr' | 'ja' | 'de' | 'it' | 'pt' | 'ru' | 'el' | 'ar' | 'hi' | 'ko' | 'zh';
export type MainHudDirection = 'es-en' | 'en-es' | 'en-tr' | 'tr-en';
export type StudyDirection =
  | 'es-en'
  | 'en-es'
  | 'en-tr'
  | 'tr-en'
  | 'fr-en'
  | 'en-fr'
  | 'fr-tr'
  | 'tr-fr'
  | 'ja-en'
  | 'en-ja'
  | 'ja-tr'
  | 'tr-ja'
  | 'de-en'
  | 'en-de'
  | 'it-en'
  | 'en-it'
  | 'pt-en'
  | 'en-pt'
  | 'ru-en'
  | 'en-ru'
  | 'el-en'
  | 'en-el'
  | 'ar-en'
  | 'en-ar'
  | 'hi-en'
  | 'en-hi'
  | 'ko-en'
  | 'en-ko'
  | 'zh-en'
  | 'en-zh'
  // Same-language decks: exam prep (TYT/AYT → tr-tr, SAT → en-en), definitions, facts
  | 'tr-tr'
  | 'en-en';
export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type FrenchLevel = CefrLevel;
export type JapaneseLevel =
  | 'JLPT N5'
  | 'JLPT N4'
  | 'JLPT N3'
  | 'JLPT N2'
  | 'JLPT N1';
/** Stages of the "learn to read" courses (alphabets and other writing systems). */
export type ScriptLevel = 'Hiragana' | 'Katakana' | 'Letters' | 'Sounds' | 'Reading' | 'First words' | 'Ancient Greek';
export type VocabLevel = CefrLevel | JapaneseLevel | ScriptLevel | 'Unassigned';
/**
 * What a card teaches. `letter` = one letter or sign → its sound; `reading` = a whole word →
 * how it is read (the meaning is shown afterwards). Both come from the reading courses.
 */
export type JapaneseEntryKind = 'vocab' | 'kanji' | 'radical' | 'letter' | 'reading';
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection'
  | 'phrase'
  | 'determiner';

export type DailyGoalOption = 10 | 20 | 30 | 50 | 0; // 0 = Unlimited
export type LeagueTier = 'bronze' | 'silver' | 'gold' | 'diamond';
export type UiLanguage = 'en' | 'tr';
export type ThemeMode = 'light' | 'dark';
export type ProfileVisibility = 'public' | 'friends' | 'private';

export interface PrivacySettings {
  profile_visibility: ProfileVisibility;
  show_on_leaderboard: boolean;
  show_streak_to_friends: boolean;
  allow_friend_requests: boolean;
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  role: 'owner' | 'member';
  ui_language: UiLanguage;
  preferred_direction: StudyDirection;
  preferred_level: CefrLevel;
  daily_goal: DailyGoalOption;
  theme: ThemeMode;
  invite_code: string;
  privacy_settings: PrivacySettings;
  xp_total: number;
  current_level: number;
  streak_count: number;
  longest_streak: number;
  last_study_date: string | null;
  league_tier: LeagueTier;
}

export interface DatasetSource {
  id: string;
  name: string;
  license: string;
  source_url: string | null;
  attribution: string;
  word_count: number;
  created_at: string;
}

export interface RawVocabEntry {
  id?: string;
  source_id?: string;
  language: VocabLanguage;
  canonical_word: string;
  part_of_speech: PartOfSpeech;
  gender?: 'm' | 'f' | null;
  article?: 'el' | 'la' | null;
  cefr_level?: CefrLevel | null;
  level_label?: VocabLevel;
  semantic_domain: string;
  sense_index: number;
  definition_note?: string;
  example_sentence: string;
  target_language: VocabLanguage;
  translation_text: string;
  turkish_translation?: string;
  example_translation: string;
  frequency_rank?: number | null;
  corpus_source?: string;
  // French optional metadata
  french_gender?: 'm' | 'f' | 'm/f' | null;
  plural?: string;
  pronunciation?: string;
  // Japanese / Kanji optional metadata (never forced into CEFR)
  entry_kind?: JapaneseEntryKind;
  kanji?: string;
  hiragana?: string;
  katakana?: string;
  romaji?: string;
  onyomi?: string;
  kunyomi?: string;
  onyomi_note?: string;
  kunyomi_note?: string;
  stroke_count?: number | null;
  /** Key of a picture saved in IndexedDB (see lib/imageStore.ts), shown on the card. */
  image_ref?: string;
  /** Hand-written or AI-made wrong answers for multiple choice (otherwise other cards are used). */
  choices?: string[];
  school_grade?: string;
  jlpt_level?: JapaneseLevel | null;
  jlpt_raw_level?: string;
  /** Other spellings accepted when the answer is typed (e.g. "chai" for "chay"). */
  alt_answers?: string[];
  /** What the speaker button should say when it isn't the card's own word (e.g. an example word for a letter). */
  spoken_text?: string;
}

export interface StudyCard {
  senseId: string;
  lemmaId: string;
  sourceId?: string;
  direction: StudyDirection;
  promptLanguage: VocabLanguage;
  targetLanguage: VocabLanguage;
  promptWord: string;
  correctTranslation: string;
  partOfSpeech: PartOfSpeech;
  spanishArticle: 'el' | 'la' | null;
  spanishGender: 'm' | 'f' | null;
  spanishSide: 'prompt' | 'target' | null;
  cefrLevel?: CefrLevel | null;
  levelLabel: string;
  jlptLevel?: JapaneseLevel | null;
  jlptRawLevel?: string;
  semanticDomain: string;
  definitionNote?: string;
  exampleSentence: string;
  exampleTranslation: string;
  frequencyRank?: number | null;
  corpusSource?: string;
  frenchGender?: 'm' | 'f' | 'm/f' | null;
  plural?: string;
  pronunciation?: string;
  entryKind?: JapaneseEntryKind;
  kanji?: string;
  hiragana?: string;
  katakana?: string;
  romaji?: string;
  onyomi?: string;
  kunyomi?: string;
  onyomiNote?: string;
  kunyomiNote?: string;
  strokeCount?: number | null;
  imageRef?: string;
  /** Wrong answers written for this card (multiple choice). */
  choices?: string[];
  altAnswers?: string[];
  spokenText?: string;
}

export interface SpanishLevelSummary {
  level: CefrLevel;
  count: number;
  nounCount: number;
  verbCount: number;
  adjectiveCount: number;
  curatedCount: number;
  frequencyCount: number;
  minRank: number | null;
  maxRank: number | null;
}

export interface SpanishCorpusManifest {
  version: number;
  createdAt: string;
  sourceName: string;
  totalEntries: number;
  levels: Record<CefrLevel, SpanishLevelSummary>;
}

export interface SrsStateRecord {
  senseId: string;
  direction: StudyDirection;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number; // 0:New, 1:Learning, 2:Review, 3:Relearning
  learning_steps?: number;
  last_review: string | null;
  due: string;
  first_correct_awarded: boolean;
  // --- Learning history (all optional so older saved progress still loads) ---
  /** When the learner first met this card. */
  first_seen?: string;
  /** Correct answers typed from memory (exact, not near misses). */
  typed_correct?: number;
  /** Correct multiple-choice answers (and typed near misses). */
  choice_correct?: number;
  /** All wrong answers, retries included. */
  wrong_count?: number;
  /** Right answers in a row (first tries only). */
  streak?: number;
  /** Last ≤12 answers, oldest first: T = typed right, C = choice right, x = wrong. */
  recent?: string;
  /** Distinct days (YYYY-MM-DD) with a correct first-try answer — last 8 kept. */
  success_days?: string[];
  /** Longest gap (days) the learner bridged with a correct answer. */
  best_gap_days?: number;
}

/** How the question was asked. */
export type QuestionMode = 'choice' | 'typed';

/** Mastery stages, weakest → strongest. */
export type MasteryStage = 'new' | 'introduced' | 'developing' | 'familiar' | 'secure' | 'mastered';

export interface MultipleChoiceOption {
  senseId: string;
  label: string; // 'A' | 'B' | 'C' | 'D'
  translationText: string;
  promptWord: string;
  spanishArticle: 'el' | 'la' | null;
  spanishSide: 'prompt' | 'target' | null;
  isCorrect: boolean;
}

export interface VocabularyDeck {
  id: string;
  owner_id: string | null;
  owner_username?: string;
  title: string;
  description: string;
  direction: StudyDirection;
  cefr_level: VocabLevel;
  is_public: boolean;
  is_official: boolean;
  share_code: string;
  sense_ids: string[];
  created_at: string;
  /** Small JPEG data URL (resized in the browser) shown as the deck cover. */
  cover_image?: string | null;
  /** Community publishing state: only "published" decks are visible to everyone. */
  publish_status?: 'private' | 'pending' | 'published' | 'rejected';
  /** Where the cards came from, so imported decks aren't published by accident. */
  imported_from?: 'anki' | 'ai';
}

export interface DailyStat {
  stat_date: string;
  words_studied: number;
  unique_words_studied: number;
  correct_answers: number;
  total_answers: number;
  xp_earned: number;
  goal_target: number;
  goal_completed: boolean;
}

export interface FriendshipRecord {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  friend_profile: {
    id: string;
    username: string;
    display_name: string;
    xp_total: number;
    current_level: number;
    streak_count: number;
    league_tier: LeagueTier;
    privacy_settings: PrivacySettings;
  };
  direction: 'incoming' | 'outgoing';
}

export interface DeckChallengeRecord {
  id: string;
  challenger_id: string;
  challenged_id: string;
  challenger_name: string;
  challenged_name: string;
  deck_id: string;
  deck_title: string;
  direction: StudyDirection;
  challenger_score: number | null;
  challenger_time_ms: number | null;
  challenged_score: number | null;
  challenged_time_ms: number | null;
  status: 'pending' | 'completed';
  created_at: string;
}

export interface LeaderboardRow {
  user_id: string;
  username: string;
  display_name: string;
  league_tier: LeagueTier;
  current_level: number;
  streak_count: number;
  period_xp: number;
  is_self: boolean;
}

export interface AchievementDef {
  code: string;
  title_en: string;
  title_tr: string;
  description_en: string;
  description_tr: string;
  threshold: number;
  xp_reward: number;
}

export interface ChallengeDef {
  id: string;
  code: string;
  cadence: 'daily' | 'weekly';
  metric: 'unique_words' | 'correct_answers' | 'streak_days';
  target_value: number;
  xp_reward: number;
  title_en: string;
  title_tr: string;
}
