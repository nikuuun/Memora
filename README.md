# Memora

A photo app for iPhone that helps you clean up your camera roll, share albums
with friends, shoot with retro digicam looks, and turn photos into stories.

Built with Expo (React Native, SDK 58) and TypeScript.

## Features

**Clean**: sort through your library without fear of losing anything.
- Your library is indexed on the phone (SQLite), so filters are instant.
- Keyword chips: Screenshots, Videos, Long videos, Live Photos, Selfies,
  Bursts, your albums and years. Combine them to narrow down.
- Swipe one by one, or select a whole group. Swiping only *marks* a photo;
  nothing is deleted until you confirm once on the Review screen, and iOS
  keeps deleted items in Recently Deleted for 30 days.
- To review / Reviewed split, so photos you've decided to keep don't come back.
- Videos play in place, at 1x, 1.5x or 2x.
- **Smart keywords** (optional): Food, Receipts, Memes, Blurry, Group photos
  and more, from a zero-shot CLIP classifier (see [classifier/](classifier/)).
  Off until you turn it on.

**Shared**: shared albums stored in Google Drive.
- Create an album, invite friends by email, add photos, save them back to
  your library. Album = a Drive folder, members = its editors.

**Camera**: a digicam with 12 looks (Daily CCD, Night Flash, Y2K, Disposable,
Instant…), applied as real pixel filters with a Skia shader, plus a date stamp.
Shots land in your Roll, can be re-edited, and are saved to a "Memora" album.

**Create**: 10 story templates (Classic Grid, Polaroid Stack, Film Strip,
Magazine Cover, Then & Now…). Fill them with your photos and save as an image.

## Run it

You need Node.js 20.19+ and the **Expo Go** app on your iPhone.

```bash
git clone https://github.com/nikuuun/Memora.git
cd Memora
npm install
npx expo start --go
```

Scan the QR code with the iPhone Camera app. The phone and computer must be
on the same Wi-Fi (or add `--tunnel`).

Google sign-in for Shared albums doesn't work in Expo Go. It needs a
development build of the app, made once on a Mac: see
[MAC_BUILD.md](MAC_BUILD.md).

Before committing: `npx tsc --noEmit` and `npx expo lint`.

## Project structure

```
app/                   screens (Expo Router: each file is a route)
  (tabs)/              Home, Shared, Clean, Camera, Create
  review.tsx           the one place photos are actually deleted
  deck.tsx, grid.tsx   swipe and select views for Clean
  album/               shared album screens
  create/[id].tsx      template editor
  roll.tsx, shot/      camera roll and shot editor
src/
  db/                  SQLite index of the photo library, keyword queries
  classify/            smart keywords: talks to the classifier server
  drive/               Google sign-in and Drive API for shared albums
  shared/              shared album state
  digicam/             camera looks (Skia shaders) and saved shots
  camera/              camera settings and overlays
  create/              story templates
  components/          shared UI (Text, Chip, SwipeCard, …)
  theme.ts             colours, fonts and spacing
classifier/            Python server for smart keywords (FastAPI + CLIP)
design/                design reference: Figma prototype and layouts
scripts/               a Google Drive sharing test, run on a computer
```

## Privacy

- The photo library is read and indexed on the phone.
- Photos leave the phone only when you add them to a shared album (they go to
  Google Drive) or turn on Smart keywords (small previews go to the classifier,
  which tags them in memory and stores nothing).

## Team

- [nikuuun](https://github.com/nikuuun): app development
- [linhant](https://github.com/linhant): design (Figma, template layouts)
- [HannahMPark](https://github.com/HannahMPark): Google Drive sharing
