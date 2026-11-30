/**
 * Talks to the classifier server (classifier/ in this repo, hosted on Maritime).
 *
 * Set these in .env.local (not committed):
 *   EXPO_PUBLIC_CLASSIFIER_URL=https://your-service.example.com
 *   EXPO_PUBLIC_CLASSIFIER_KEY=the MEMORA_API_KEY secret you set on the server
 *
 * EXPO_PUBLIC_ values are built into the app, so anyone with the app could
 * dig the key out. That's fine for a demo (it only stops random traffic from
 * using your credits); a public release should give each user their own token.
 */

import { File } from 'expo-file-system';

export const CLASSIFIER_URL = (process.env.EXPO_PUBLIC_CLASSIFIER_URL ?? '').replace(/\/+$/, '');
const CLASSIFIER_KEY = process.env.EXPO_PUBLIC_CLASSIFIER_KEY ?? '';

export const classifierConfigured = CLASSIFIER_URL.length > 0;

export type ClassifyResult = { tags: { id: string; score: number }[]; error?: string };
export type ClassifyResponse = { version: string; results: ClassifyResult[] };

const TIMEOUT_MS = 60_000; // the first call after the server sleeps can be slow

export async function classifyImages(files: { uri: string; name: string }[]): Promise<ClassifyResponse> {
  const { body, boundary } = await multipart(files);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${CLASSIFIER_URL}/v1/classify`, {
      method: 'POST',
      body,
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        ...(CLASSIFIER_KEY ? { 'X-API-Key': CLASSIFIER_KEY } : {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Classifier answered ${res.status}`);
    const out = (await res.json()) as ClassifyResponse;
    if (!Array.isArray(out.results) || out.results.length !== files.length) {
      throw new Error('Classifier sent back the wrong number of results');
    }
    return out;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The upload body, built by hand: Expo's fetch doesn't accept React Native's
 * { uri, name, type } FormData parts ("Unsupported FormDataPart
 * implementation"), so each thumbnail is read into memory (~30 KB) instead.
 */
async function multipart(files: { uri: string; name: string }[]) {
  const boundary = `memora${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  for (const f of files) {
    const head = `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${f.name}"\r\nContent-Type: image/jpeg\r\n\r\n`;
    parts.push(enc.encode(head));
    parts.push(new Uint8Array(await new File(f.uri).arrayBuffer()));
    parts.push(enc.encode('\r\n'));
  }
  parts.push(enc.encode(`--${boundary}--\r\n`));
  const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    body.set(p, at);
    at += p.length;
  }
  return { body, boundary };
}
