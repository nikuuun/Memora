/**
 * Display names for the smart keywords the classifier returns (ids match
 * classifier/labels.py). Order = order of the chips in Clean.
 * Unknown ids from a newer server still show up, using the id as the label.
 */
export const AI_LABELS: Record<string, string> = {
  document: 'Documents',
  receipt: 'Receipts',
  notes: 'Notes and slides',
  meme: 'Memes',
  blurry: 'Blurry',
  dark: 'Too dark',
  group: 'Group photos',
  candid: 'Candids',
  food: 'Food',
  pets: 'Pets',
  nature: 'Nature',
  beach: 'Beach',
  sky: 'Sky and sunsets',
  city: 'City',
  party: 'Parties',
  flowers: 'Flowers',
  art: 'Art',
  snow: 'Snow',
  car: 'Cars',
  sports: 'Sports',
};

const ORDER = Object.keys(AI_LABELS);

/**
 * Not shown as chips: iOS already sorts these into its own Screenshots and
 * Selfies albums, which Clean shows as keywords, so they'd appear twice.
 */
export const AI_HIDDEN = new Set(['screenshot', 'selfie']);

export const aiLabel = (id: string) => AI_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
export const aiRank = (id: string) => {
  const i = ORDER.indexOf(id);
  return i === -1 ? ORDER.length : i;
};
