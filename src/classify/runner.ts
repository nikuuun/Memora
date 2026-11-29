import { File } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library/legacy';
import { create } from 'zustand';

import { chunk, getDb, getMeta, marks, setMeta } from '../db/db';
import { useLibrary } from '../library/store';
import { classifierConfigured, classifyImages } from './client';

/**
 * Smart keywords: works through the library newest-first, 16 photos at a
 * time. Each photo is shrunk to a small thumbnail, sent to the classifier,
 * and its keywords are saved as "ai:<keyword>" tags, which the Clean screen
 * already knows how to filter by.
 *
 * Only runs after the user turns it on (it sends thumbnails off the phone).
 * Stops by itself when everything is done and picks up new photos after the
 * next library sync. Safe to call start() as often as you like.
 */

const BATCH = 16;
const THUMB_SIDE = 384; // CLIP looks at 224px, so this is plenty
const THUMB_QUALITY = 0.7;
const OPT_IN_KEY = 'smart_keywords';
const VERSION_KEY = 'smart_keywords_version';
const BACKOFF_MS = [5_000, 30_000, 120_000];

type ClassifierState = {
  /** undefined = still loading, null = not asked yet */
  enabled: boolean | null | undefined;
  running: boolean;
  done: number; // this session
  remaining: number;
  error: string | null;
};

export const useClassifier = create<ClassifierState>()(() => ({
  enabled: undefined,
  running: false,
  done: 0,
  remaining: 0,
  error: null,
}));

let loop: Promise<void> | null = null;
let again = false;
let serverVersion: string | null = null;

export async function loadClassifierSetting() {
  const v = await getMeta(OPT_IN_KEY);
  useClassifier.setState({ enabled: v == null ? null : v === 'on' });
}

export async function setSmartKeywords(on: boolean) {
  await setMeta(OPT_IN_KEY, on ? 'on' : 'off');
  useClassifier.setState({ enabled: on, error: null });
  if (on) void startClassifier();
}

/** Turn off and delete every AI tag, so nothing from the classifier remains. */
export async function clearSmartKeywords() {
  await setSmartKeywords(false);
  const db = await getDb();
  await db.runAsync("DELETE FROM asset_tags WHERE tag LIKE 'ai:%'");
  await db.runAsync('DELETE FROM classified');
  useLibrary.getState().bump();
}

export function startClassifier(): Promise<void> {
  if (!classifierConfigured) return Promise.resolve();
  if (loop) {
    again = true;
    return loop;
  }
  loop = (async () => {
    try {
      await loadClassifierSetting();
      if (!useClassifier.getState().enabled) return;
      useClassifier.setState({ running: true, error: null });
      await run();
    } finally {
      useClassifier.setState({ running: false });
      loop = null;
    }
    if (again) {
      again = false;
      await startClassifier();
    }
  })();
  return loop;
}

type Todo = { id: string; uri: string };

async function nextBatch(): Promise<{ rows: Todo[]; remaining: number }> {
  const db = await getDb();
  // Before we know the server's version, only untouched photos count as to-do.
  const v = serverVersion ?? '';
  const pending = `a.media_type = 'photo' AND (c.asset_id IS NULL OR (? != '' AND c.version != ?))`;
  const rows = await db.getAllAsync<Todo>(
    `SELECT a.id, a.uri FROM assets a LEFT JOIN classified c ON c.asset_id = a.id
     WHERE ${pending} ORDER BY a.created DESC LIMIT ${BATCH}`,
    v,
    v,
  );
  const count = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM assets a LEFT JOIN classified c ON c.asset_id = a.id WHERE ${pending}`,
    v,
    v,
  );
  return { rows, remaining: count?.n ?? 0 };
}

async function run() {
  const db = await getDb();
  await db.runAsync('DELETE FROM classified WHERE asset_id NOT IN (SELECT id FROM assets)');
  serverVersion ??= await getMeta(VERSION_KEY);

  let failures = 0;
  for (;;) {
    if (!useClassifier.getState().enabled) return; // turned off mid-way
    const { rows, remaining } = await nextBatch();
    useClassifier.setState({ remaining });
    if (!rows.length) return;

    const thumbs = await Promise.all(rows.map(makeThumb));
    const ready = rows.map((r, i) => ({ row: r, thumb: thumbs[i] })).filter((x) => x.thumb);
    // Photos we can't read here (iCloud-only, broken files) are marked done so
    // we don't retry them forever. They'll be tried again on a new version.
    const unreadable = rows.filter((_, i) => !thumbs[i]).map((r) => r.id);

    try {
      if (ready.length) {
        const res = await classifyImages(ready.map((x) => ({ uri: x.thumb!, name: `${x.row.id.replace(/\W/g, '_')}.jpg` })));
        if (res.version !== serverVersion) {
          serverVersion = res.version;
          await setMeta(VERSION_KEY, res.version);
        }
        await save(
          ready.map((x, i) => ({ id: x.row.id, tags: res.results[i].tags.map((t) => t.id) })),
          res.version,
        );
      }
      if (unreadable.length) await save(unreadable.map((id) => ({ id, tags: [] })), serverVersion ?? 'unreadable');
      failures = 0;
      useClassifier.setState((s) => ({ done: s.done + rows.length, error: null }));
      useLibrary.getState().bump(); // new chips and counts appear as we go
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      useClassifier.setState({ error: `Smart keywords paused: ${message}` });
      if (failures >= BACKOFF_MS.length) return; // try again on the next app open
      await sleep(BACKOFF_MS[failures++]);
    } finally {
      for (const t of thumbs) if (t) deleteQuietly(t);
    }
  }
}

async function save(items: { id: string; tags: string[] }[], version: string) {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const part of chunk(items, 100)) {
      const ids = part.map((p) => p.id);
      await db.runAsync(`DELETE FROM asset_tags WHERE tag LIKE 'ai:%' AND asset_id IN (${marks(ids.length)})`, ids);
      const pairs = part.flatMap((p) => p.tags.map((t) => [`ai:${t}`, p.id]));
      if (pairs.length) {
        await db.runAsync(
          `INSERT OR IGNORE INTO asset_tags (tag, asset_id) VALUES ${pairs.map(() => '(?, ?)').join(', ')}`,
          pairs.flat(),
        );
      }
      await db.runAsync(
        `INSERT OR REPLACE INTO classified (asset_id, version, at) VALUES ${part.map(() => '(?, ?, ?)').join(', ')}`,
        part.flatMap((p) => [p.id, version, now]),
      );
    }
  });
}

/** A small JPEG in the cache folder, or null if the photo isn't on the phone. */
async function makeThumb(row: Todo): Promise<string | null> {
  try {
    // No iCloud downloads: that would use data and be slow. Skipped photos
    // are fine; most people's recent photos are on the phone.
    const info = await MediaLibrary.getAssetInfoAsync(row.id, { shouldDownloadFromNetwork: false });
    const sources = [info.localUri, row.uri].filter((s): s is string => !!s);
    for (const src of sources) {
      try {
        const ref = await ImageManipulator.ImageManipulator.manipulate(src, {
          maxWidth: THUMB_SIDE,
          maxHeight: THUMB_SIDE,
        }).renderAsync();
        const out = await ref.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: THUMB_QUALITY });
        return out.uri;
      } catch {
        // try the next source
      }
    }
  } catch {
    // asset vanished or can't be read
  }
  return null;
}

function deleteQuietly(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // cache files get cleaned up by the system anyway
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
