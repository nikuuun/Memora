import { getDb } from '../db/db';
import { listShotsBetween } from '../digicam/shots';
import { useLibrary } from '../library/store';

/**
 * The daily journal. A day counts as journaled when it has a note, a Memora
 * camera shot, or both: the daily prompt's photo and the line about the day
 * together make one entry. Days are local dates, "YYYY-MM-DD".
 */

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export async function getNote(day: string) {
  const db = await getDb();
  const row = await db.getFirstAsync<{ note: string }>('SELECT note FROM journal WHERE day = ?', day);
  return row?.note ?? '';
}

/** Saves (or, when empty, removes) a day's note. */
export async function saveNote(day: string, note: string) {
  const db = await getDb();
  const text = note.trim();
  if (text) {
    await db.runAsync(
      'INSERT INTO journal (day, note, updated) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET note = excluded.note, updated = excluded.updated',
      day,
      text,
      Date.now(),
    );
  } else {
    await db.runAsync('DELETE FROM journal WHERE day = ?', day);
  }
  useLibrary.getState().bump(); // refresh the week stars and streak
}

/** Every day with a note or a shot, newest first (about the last year is plenty for a streak). */
async function journaledDays(): Promise<Set<string>> {
  const db = await getDb();
  const since = Date.now() - 400 * 86_400_000;
  const [notes, shots] = await Promise.all([
    db.getAllAsync<{ day: string }>('SELECT day FROM journal'),
    db.getAllAsync<{ created: number }>('SELECT created FROM shots WHERE created >= ?', since),
  ]);
  const days = new Set(notes.map((n) => n.day));
  for (const s of shots) days.add(dayKey(new Date(s.created)));
  return days;
}

export type JournalWeek = {
  /** Monday to Sunday of this week. */
  days: { letter: string; done: boolean; today: boolean; future: boolean }[];
  /** Days in a row up to today (or up to yesterday, if today isn't done yet). */
  streak: number;
};

export async function loadJournalWeek(now = new Date()): Promise<JournalWeek> {
  const done = await journaledDays();
  const today = dayKey(now);

  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = 'MTWTFSS'.split('').map((letter, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = dayKey(d);
    return { letter, done: done.has(key), today: key === today, future: key > today };
  });

  let streak = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!done.has(today)) cursor.setDate(cursor.getDate() - 1);
  while (done.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { days, streak };
}

/** Longest run of journaled days ever (within the last ~year). */
export async function longestStreak(): Promise<number> {
  const days = [...(await journaledDays())].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of days) {
    const d = new Date(`${key}T12:00:00`);
    run = prev && Math.round((d.getTime() - prev.getTime()) / 86_400_000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export type MonthDay = { day: string; date: number; note: boolean; photo: string | null };

/** Every day of a month (month 0-11) with whether it has a note and its newest Memora shot. */
export async function loadMonth(year: number, month: number): Promise<MonthDay[]> {
  const db = await getDb();
  const from = new Date(year, month, 1).getTime();
  const to = new Date(year, month + 1, 1).getTime();
  const prefix = `${year}-${pad(month + 1)}-`;
  const [notes, shots] = await Promise.all([
    db.getAllAsync<{ day: string }>('SELECT day FROM journal WHERE day LIKE ?', `${prefix}%`),
    listShotsBetween(from, to),
  ]);
  const withNote = new Set(notes.map((n) => n.day));
  const photo = new Map<string, string>();
  for (const s of shots) {
    const key = dayKey(new Date(s.created));
    if (!photo.has(key)) photo.set(key, s.developedUri); // newest first
  }
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => {
    const day = `${prefix}${pad(i + 1)}`;
    return { day, date: i + 1, note: withNote.has(day), photo: photo.get(day) ?? null };
  });
}

/** One day's entry: its note and every Memora shot taken that day. */
export async function loadEntry(day: string) {
  const start = new Date(`${day}T00:00:00`).getTime();
  const [note, shots] = await Promise.all([getNote(day), listShotsBetween(start, start + 86_400_000)]);
  return { note, shots };
}

export async function countNotes() {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM journal');
  return row?.n ?? 0;
}

export type DayPhoto = { id: string; uri: string; created: number; year: number; width: number; height: number };

/** Photos from this month and day in earlier years, newest year first. */
export async function loadOnThisDay(now = new Date()): Promise<DayPhoto[]> {
  const db = await getDb();
  return db.getAllAsync<DayPhoto>(
    `SELECT id, uri, created, year, width, height FROM assets
     WHERE media_type = 'photo' AND year < ? AND year > 1990
       AND strftime('%m-%d', created / 1000, 'unixepoch', 'localtime') = ?
     ORDER BY created DESC LIMIT 12`,
    now.getFullYear(),
    `${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
  );
}

/** Daily photo prompts. The same prompt all day, a new one tomorrow. */
const PROMPTS: [string, string][] = [
  ['Shoot something ', 'silly'],
  ['Shoot something ', 'blue'],
  ['Your shoes, ', 'today'],
  ['The view from ', 'where you are'],
  ['Something that made you ', 'smile'],
  ['What you ate ', 'today'],
  ['A tiny ', 'detail'],
  ['Shoot something ', 'golden'],
  ['Your favourite ', 'corner'],
  ['Someone you ', 'love'],
  ['Something ', 'old'],
  ['The sky, ', 'right now'],
];

export function promptFor(now = new Date()) {
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  const [title, em] = PROMPTS[dayOfYear % PROMPTS.length];
  return { title, em };
}
