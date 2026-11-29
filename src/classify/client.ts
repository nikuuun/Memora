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

export const CLASSIFIER_URL = (process.env.EXPO_PUBLIC_CLASSIFIER_URL ?? '').replace(/\/+$/, '');
const CLASSIFIER_KEY = process.env.EXPO_PUBLIC_CLASSIFIER_KEY ?? '';

export const classifierConfigured = CLASSIFIER_URL.length > 0;

export type ClassifyResult = { tags: { id: string; score: number }[]; error?: string };
export type ClassifyResponse = { version: string; results: ClassifyResult[] };

const TIMEOUT_MS = 60_000; // the first call after the server sleeps can be slow

export async function classifyImages(files: { uri: string; name: string }[]): Promise<ClassifyResponse> {
  const form = new FormData();
  for (const f of files) {
    // React Native's FormData uploads a local file from { uri, name, type }.
    form.append('files', { uri: f.uri, name: f.name, type: 'image/jpeg' } as unknown as Blob);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${CLASSIFIER_URL}/v1/classify`, {
      method: 'POST',
      body: form,
      headers: CLASSIFIER_KEY ? { 'X-API-Key': CLASSIFIER_KEY } : undefined,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Classifier answered ${res.status}`);
    const body = (await res.json()) as ClassifyResponse;
    if (!Array.isArray(body.results) || body.results.length !== files.length) {
      throw new Error('Classifier sent back the wrong number of results');
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}
