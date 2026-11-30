import { getDb, STATUS } from '../db/db';
import { type Template, TEMPLATES } from './templates';

/** Create groups the templates by aesthetic. Template ids are from templates.tsx. */
export type Category = { id: string; name: string; blurb: string; templates: Template[] };

const pick = (ids: string[]) => ids.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t): t is Template => !!t);

export const CATEGORIES: Category[] = [
  { id: 'y2k', name: 'Y2K', blurb: 'Glossy, loud, a little chaotic', templates: pick(['magazine-cover', 'mosaic', 'scrapbook']) },
  {
    id: 'retro',
    name: 'Retro',
    blurb: 'Film, prints and polaroids',
    templates: pick(['polaroid-stack', 'film-strip', 'then-now', 'year-in-photos']),
  },
  { id: 'simple', name: 'Simple', blurb: 'Clean layouts that let photos talk', templates: pick(['classic-grid', 'hero-three', 'story-trio']) },
];

/** Mood words people type into the Story Studio, per category. */
const MOODS: Record<string, string[]> = {
  y2k: ['y2k', '2000s', 'glossy', 'loud', 'chaotic', 'fun', 'party', 'bold', 'pop', 'bright', 'magazine', 'cute', 'chrome', 'sparkly'],
  retro: ['retro', 'vintage', 'film', 'nostalgic', 'nostalgia', 'old', 'warm', 'polaroid', 'analog', 'throwback', 'memories', 'dreamy', 'soft'],
  simple: ['simple', 'clean', 'minimal', 'minimalist', 'calm', 'quiet', 'classic', 'neat', 'grid', 'tidy'],
};

/** True when two words are the same or one typo apart (a letter added, missing or swapped). */
function close(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Templates matching what was typed in the Story Studio: category names and
 * mood words ("dreamy", "nostalgic"), and template names, forgiving one typo
 * per word ("y2l" finds Y2K). Best matches first.
 */
export function searchTemplates(query: string): Template[] {
  const typed = words(query);
  if (!typed.length) return [];
  const score = new Map<Template, number>();
  const add = (t: Template, s: number) => score.set(t, (score.get(t) ?? 0) + s);
  const hits = (candidates: string[]) => typed.some((w) => candidates.some((c) => close(w, c) || (w.length >= 2 && c.startsWith(w))));

  for (const cat of CATEGORIES) {
    if (hits([cat.id, ...words(cat.name), ...(MOODS[cat.id] ?? [])])) cat.templates.forEach((t) => add(t, 1));
  }
  for (const t of TEMPLATES) {
    if (hits(words(t.name))) add(t, 2);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/** Shown greyed out under the real categories. */
export const COMING_SOON = { name: 'Dreamy', blurb: 'Coming soon' };

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id);

/**
 * Photos to fill template previews with: the user's own Favorites first, then
 * their newest photos, never screenshots or photos marked for deletion. Read
 * from the phone at runtime, so nothing personal ships with the app.
 */
export async function loadSamplePhotos(limit = 16): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ uri: string }>(
    `SELECT a.uri FROM assets a
     WHERE a.media_type = 'photo' AND a.status != ?
       AND NOT EXISTS (SELECT 1 FROM asset_tags t WHERE t.asset_id = a.id AND t.tag = 'sub:screenshot')
     ORDER BY EXISTS (SELECT 1 FROM asset_tags t WHERE t.asset_id = a.id AND t.tag = 'smart:favorites') DESC,
              a.created DESC
     LIMIT ?`,
    STATUS.marked,
    limit,
  );
  return rows.map((r) => r.uri);
}

/** A different run of sample photos for each template, so neighbours don't repeat. */
export function samplesFor(samples: string[], index: number, slots: number) {
  if (!samples.length) return [];
  return Array.from({ length: slots }, (_, i) => samples[(index * 3 + i) % samples.length]);
}
