import { File, Paths } from 'expo-file-system';
import { create } from 'zustand';

import { getMeta, setMeta } from '../db/db';

/**
 * The user's profile: name, @username and photo. Kept on this phone only
 * (meta table + a copy of the photo in the app's documents folder).
 */
type Profile = {
  loaded: boolean;
  name: string;
  username: string;
  /** file:// URI of the profile photo, or '' for none. */
  photo: string;
};

export const useProfile = create<Profile>()(() => ({ loaded: false, name: '', username: '', photo: '' }));

const KEYS = { name: 'profile_name', username: 'profile_username', photo: 'profile_photo' } as const;

export async function loadProfile() {
  const [name, username, photo] = await Promise.all([getMeta(KEYS.name), getMeta(KEYS.username), getMeta(KEYS.photo)]);
  useProfile.setState({ loaded: true, name: name ?? '', username: username ?? '', photo: photo ?? '' });
}

export async function saveName(name: string) {
  useProfile.setState({ name: name.trim() });
  await setMeta(KEYS.name, name.trim());
}

/** Usernames: lowercase letters, numbers, dots and underscores, up to 24. */
export const cleanUsername = (u: string) =>
  u
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);

export async function saveUsername(username: string) {
  const u = cleanUsername(username);
  useProfile.setState({ username: u });
  await setMeta(KEYS.username, u);
}

/** Copies a picked image into the app's documents folder and uses it as the profile photo. */
export async function saveProfilePhoto(pickedUri: string) {
  // A new file name each time, so cached copies of the old photo aren't shown.
  const dest = new File(Paths.document, `profile-${Date.now()}.jpg`);
  new File(pickedUri).copy(dest);
  const old = useProfile.getState().photo;
  if (old) {
    try {
      new File(old).delete();
    } catch {
      // already gone
    }
  }
  useProfile.setState({ photo: dest.uri });
  await setMeta(KEYS.photo, dest.uri);
}
