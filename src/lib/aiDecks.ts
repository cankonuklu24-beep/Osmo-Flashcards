/**
 * AI deck maker (browser side). Sends a PDF, photos or notes to the make-deck
 * Supabase Edge Function, which asks Gemini for flashcards with wrong answers.
 */
import { cloud, getSession } from './cloud';
import { resizeImageToDataUrl } from './images';
import type { CustomCardInput } from './customCards';

export interface AiQuota {
  plan: 'free' | 'premium';
  used: number;
  limit: number;
}

export interface AiDeckRequest {
  files: File[];
  text: string;
  count: number;
  mode: 'qa' | 'terms';
  /** 'auto' keeps the material's language */
  language: string;
  topic?: string;
}

export interface AiDeckResult {
  title: string;
  cards: CustomCardInput[];
  quota: AiQuota;
}

export const AI_MAX_FILES = 6;
export const AI_MAX_PDF_BYTES = 8 * 1024 * 1024;

export class AiDeckError extends Error {
  constructor(
    message: string,
    public code: 'signin' | 'limit' | 'setup' | 'input' | 'failed',
    public quota?: AiQuota,
  ) {
    super(message);
  }
}

export async function fetchAiQuota(): Promise<AiQuota | null> {
  if (!cloud) return null;
  if (!(await getSession())) return null;
  const { data, error } = await cloud.rpc('ai_quota');
  if (error || !data) return null;
  return data as AiQuota;
}

function readAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

async function toPayloadFile(file: File): Promise<{ mimeType: string; data: string }> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    if (file.size > AI_MAX_PDF_BYTES) throw new AiDeckError('That PDF is too big. Keep it under 8 MB.', 'input');
    return { mimeType: 'application/pdf', data: await readAsBase64(file) };
  }
  if (file.type.startsWith('image/')) {
    // Big enough to read small print, small enough to send quickly
    const dataUrl = await resizeImageToDataUrl(file, 1800, 0.85);
    return { mimeType: 'image/jpeg', data: dataUrl.replace(/^data:[^,]*,/, '') };
  }
  throw new AiDeckError('Only PDFs and photos work.', 'input');
}

export async function makeDeckWithAi(req: AiDeckRequest): Promise<AiDeckResult> {
  if (!cloud) throw new AiDeckError('The AI deck maker opens once accounts are live.', 'setup');
  if (!(await getSession())) throw new AiDeckError('Sign in to use the AI deck maker.', 'signin');

  const files = await Promise.all(req.files.slice(0, AI_MAX_FILES).map(toPayloadFile));
  const { data, error } = await cloud.functions.invoke('make-deck', {
    body: {
      files,
      text: req.text,
      count: req.count,
      mode: req.mode,
      language: req.language === 'auto' ? undefined : req.language,
      topic: req.topic,
    },
  });

  if (error) {
    // Non-2xx answers carry a JSON body with the reason
    let payload: { error?: string; quota?: AiQuota } = {};
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') payload = await ctx.json();
    } catch {
      /* not JSON */
    }
    if (payload.error === 'limit') throw new AiDeckError('limit', 'limit', payload.quota);
    if (payload.error === 'signin') throw new AiDeckError('Sign in to use the AI deck maker.', 'signin');
    throw new AiDeckError(payload.error || 'The AI deck maker is not reachable right now. Try again soon.', 'failed');
  }

  const result = data as { title: string; cards: Array<{ front: string; back: string; choices: string[] }>; quota: AiQuota };
  return {
    title: result.title,
    cards: result.cards.map((c) => ({ front: c.front, back: c.back, choices: c.choices })),
    quota: result.quota,
  };
}
