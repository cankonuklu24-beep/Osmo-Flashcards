/**
 * Optional online features (accounts, publishing decks, community review).
 *
 * Osmo works fully offline as a guest: progress lives in this browser.
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set (see docs/BACKEND_SETUP.md),
 * people can create an account to sync, publish decks and report bad content.
 * Without them, every function here is a safe no-op and the UI hides the online bits.
 */
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { VocabularyDeck } from '../types/vocab';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cloud: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

export const cloudEnabled = cloud !== null;

/** Bucket in Supabase Storage that holds deck cover images. */
const COVER_BUCKET = 'deck-covers';

function requireCloud(): SupabaseClient {
  if (!cloud) throw new Error('Online features are not set up yet.');
  return cloud;
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

/** Sends a one-time sign-in link. Works as sign-up too: new emails get an account. */
export async function signInWithEmail(email: string): Promise<void> {
  const { error } = await requireCloud().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
  });
  if (error) throw error;
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await requireCloud().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (!cloud) return;
  await cloud.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  if (!cloud) return null;
  const { data } = await cloud.auth.getSession();
  return data.session;
}

export function onSessionChange(cb: (session: Session | null) => void): () => void {
  if (!cloud) return () => undefined;
  const { data } = cloud.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

// ---------------------------------------------------------------------------
// Progress sync (whole local workspace as one JSON blob per user — simple and enough for now)
// ---------------------------------------------------------------------------

export async function pushWorkspace(userId: string, workspace: unknown): Promise<void> {
  if (!cloud) return;
  const { error } = await cloud
    .from('user_workspaces')
    .upsert({ user_id: userId, data: workspace, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function pullWorkspace(userId: string): Promise<unknown | null> {
  if (!cloud) return null;
  const { data, error } = await cloud
    .from('user_workspaces')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as { data: unknown } | null)?.data ?? null;
}

// ---------------------------------------------------------------------------
// Community decks
// ---------------------------------------------------------------------------

export type PublishStatus = 'pending' | 'published' | 'rejected' | 'hidden';

export interface CommunityDeck {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  description: string;
  direction: string;
  level: string;
  cover_url: string | null;
  cards: Array<{ front: string; back: string; image_url?: string | null }>;
  status: PublishStatus;
  report_count: number;
  created_at: string;
}

async function uploadCover(userId: string, deckId: string, dataUrl: string): Promise<string> {
  const client = requireCloud();
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${userId}/${deckId}.jpg`;
  const { error } = await client.storage
    .from(COVER_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  return client.storage.from(COVER_BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Sends a deck for review. It starts as "pending" and only becomes visible to everyone
 * once a moderator (or enough community approvals) marks it "published".
 */
export async function submitDeckForReview(
  deck: VocabularyDeck,
  cards: CommunityDeck['cards'],
  ownerName: string,
): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Sign in to publish decks.');
  const userId = session.user.id;

  const coverUrl = deck.cover_image ? await uploadCover(userId, deck.id, deck.cover_image) : null;

  const { error } = await client.from('community_decks').upsert({
    // Prefixed with the user id so two people's local deck ids can never collide
    id: `${userId}:${deck.id}`,
    owner_id: userId,
    owner_name: ownerName,
    title: deck.title,
    description: deck.description,
    direction: deck.direction,
    level: deck.cefr_level,
    cover_url: coverUrl,
    cards,
    status: 'pending',
  });
  if (error) throw error;
}

export async function fetchCommunityDecks(): Promise<CommunityDeck[]> {
  if (!cloud) return [];
  const { data, error } = await cloud
    .from('community_decks')
    .select('*')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as CommunityDeck[];
}

/** Anyone signed in can flag a deck; the database hides it automatically after enough reports. */
export async function reportDeck(deckId: string, reason: string): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Sign in to report decks.');
  const { error } = await client
    .from('deck_reports')
    .insert({ deck_id: deckId, reporter_id: session.user.id, reason });
  if (error) throw error;
}
