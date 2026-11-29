# Deploying the classifier to Maritime

Maritime builds from a GitHub repo with a **Dockerfile at the top**. Memora's
top folder is the Expo app, so the classifier is published to its own branch,
`classifier-deploy`, which holds only the contents of `classifier/`. The code
is still edited here in `classifier/`; the branch only receives copies.

## Costs (check maritime.sh/billing before you start; prices can change)

- New accounts start with a **7-day free trial** on the Starter plan.
- **A card is required** to start the trial and the first machine. Nothing is
  charged during the trial, and trial usage is capped at $20.
- **If you don't cancel within 7 days, $20 is charged** and becomes that
  month's usage credit (the Starter plan).
- This service: a **2 GB agent box is about $1/month**, awake or asleep.
- If you already have Maritime credits on your account, check on the billing
  page whether they cover the plan before adding a card.

## 1. Publish the deploy branch

From the **Memora repo root**:

```bash
git subtree split --prefix classifier -b classifier-deploy
git push origin classifier-deploy
```

After changing anything in `classifier/`, commit it, run both commands again
(add `--force` to the push if it complains), then `maritime deploy
memora-classifier`. Don't edit the `classifier-deploy` branch directly.

## 2. Install the Maritime CLI and sign in

```bash
npm install -g maritime-cli          # Windows, macOS or Linux
maritime onboard --json
```

`onboard` prints a `step`:
- `sign_in`: open the `url` it shows and confirm the `code`.
- `checkout`: the plan page, which asks for a card (see Costs above).
- `done`: you're signed in; the CLI saves the login.

After each step in the browser, run `maritime onboard --wait --json` until it
says `done`. `maritime whoami` shows who you're signed in as.

## 3. Deploy

Make up a long random string for `MEMORA_API_KEY` and keep it; the app needs
the same value. Then:

```bash
maritime create memora-classifier   --repo https://github.com/nikuuun/Memora --branch classifier-deploy   --ram 2048 --port 8080 --public -e MEMORA_API_KEY=<long-random-string>
```

`--public` gives it a URL the app can reach without a Maritime login; the API
key is what keeps strangers out. The model needs about 1.2 GB, hence 2 GB.

## 4. Check it

```bash
maritime chat memora-classifier "hello"
maritime logs memora-classifier
```

`chat` should answer "Memora classifier is running…". Then open
`https://<its-url>/health` in a browser (the URL is `webUrl` in
`maritime status memora-classifier`). The first build takes a few minutes
because it downloads PyTorch and the model.

## 5. Connect the app

In the Memora repo root, create `.env.local`:

```
EXPO_PUBLIC_CLASSIFIER_URL=https://<its-url>
EXPO_PUBLIC_CLASSIFIER_KEY=<the same long random string>
```

Then restart `npx expo start`.

## To stop paying

Delete the agent in the Maritime dashboard, and cancel the plan before day 7
if you're on the trial.
