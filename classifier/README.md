# Memora classifier (smart keywords)

Tags photos with keywords like food, receipt, meme, group photo, blurry, using
**zero-shot CLIP**: nothing is trained. Each keyword is a few plain-English
prompts in `labels.py`, and CLIP scores how well a photo matches them.

```
labels.py         the keywords and their prompts and thresholds  ← edit this
core.py           loads CLIP, scores photos against the keywords
app.py            the web API the app calls (FastAPI)
eval.py           measures accuracy on your own test photos
Dockerfile        the container you deploy to Maritime
```

The app sends a 384px preview of each photo, the server returns keywords, and
the app saves them as `ai:<keyword>` tags. They show up as chips in Clean next
to Screenshots, Videos and so on. Images are only held in memory and never
saved or logged.

## 1. Run it on your computer (Windows)

Python 3.11 or 3.12:

```bash
cd classifier
python -m venv .venv
.venv\Scripts\activate
pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
pip install -r requirements.txt pillow-heif
uvicorn app:app --port 8080
```

The first start downloads the model (about 600 MB). Then open
http://localhost:8080/docs. You can upload photos to `/v1/classify` right
in the browser and see the keywords.

## 2. Test it on your photo collection

Make a folder per keyword, named with the ids from `labels.py`:

```
testset/
  food/         photos of food
  receipt/      receipts
  screenshot/   screenshots
  meme/         memes
  blurry/       blurry shots
  none/         normal photos that should get none of the tags above
```

Each folder needs about 20–50 photos. Then:

```bash
python eval.py testset
```

For each keyword you get:
- **precision:** when it says "food", how often it's right
- **recall:** how many of the food photos it found
- **the best threshold** for your photos

To improve a keyword, reword or add prompts, or move its group's threshold.
Then bump `LABELS_VERSION` so phones re-tag their photos. Don't put `testset/`
in git; it's your personal photos.

## 3. Deploy to Maritime

The code lives here in `classifier/`. Maritime wants the `Dockerfile` at the
top of a repo, so a one-line command publishes just this folder to a small
deploy repo (`memora-classifier`). Full steps, including costs, are in
[MARITIME.md](MARITIME.md). In short:

1. Publish this folder to the deploy repo (from the Memora repo root):
   `git subtree split --prefix classifier -b classifier-deploy`, then
   `git push memora-classifier classifier-deploy:main`.
2. Create the Maritime service from that repo. It listens on `$PORT`
   (8080 if unset).
3. Add a secret named `MEMORA_API_KEY` with any long random string. Requests
   without that key are refused, which stops strangers from using your credits.
4. Give it at least **2 GB of memory**. The model plus PyTorch use about 1.2 GB.

Check it at `https://<your-maritime-url>/health`.

The first request after the server sleeps takes 10–30 s while the model loads.
After that, a batch of 16 photos takes about a second on a couple of CPU cores.

## 4. Point the app at it

In the repo root, create `.env.local` (git ignores it):

```
EXPO_PUBLIC_CLASSIFIER_URL=https://<your-maritime-url>
EXPO_PUBLIC_CLASSIFIER_KEY=<the same MEMORA_API_KEY>
```

Restart `npx expo start`. Clean then shows a **Smart keywords** card that
explains what's sent and asks the user to turn it on. Once it's on, photos are
tagged newest-first in the background, and chips like Food, Receipts and
Blurry appear as tags come in.

For local testing, use your computer's address, for example
`http://192.168.1.20:8080`. Plain http may need an exception on iOS, so a
Maritime https URL is easier.

## Good to know

- **Privacy:** smart keywords are off until the user turns them on in Clean,
  and "Turn off" removes every AI tag from the phone. The photo permission text
  in `app.json` mentions that previews leave the phone when it's on.
- **The key in the app isn't secret:** anything starting with `EXPO_PUBLIC_` can
  be dug out of the app. That's fine for a demo. A public release should give
  each signed-in user their own token.
- **Later, on-device:** to run this free with nothing leaving the phone, swap
  the model for MobileCLIP and run it on the phone. Apple publishes Core ML
  versions. The keywords, `ai:` tags and Clean chips stay the same; only
  `src/classify/runner.ts` changes where it gets tags from.
