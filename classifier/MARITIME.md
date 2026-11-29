# Deploying the classifier to Maritime

Maritime builds from a GitHub repo with a **Dockerfile at the repo root**.
Memora's root is the Expo app, so the classifier is published to its own small
deploy repo (step 1).

## Costs (check maritime.sh/billing before you start; prices can change)

- New accounts start with a **7-day free trial** on the Starter plan.
- **A card is required** to start the trial and the first machine. Nothing is
  charged during the trial, and trial usage is capped at $20.
- **If you don't cancel within 7 days, $20 is charged** and becomes that
  month's usage credit (the Starter plan).
- This service: a **2 GB agent box is about $1/month**, awake or asleep.
- If you already have Maritime credits on your account, check on the billing
  page whether they cover the plan before adding a card.

## 1. Make the deploy repo

Maritime builds from a repo with the `Dockerfile` at the top, so the
classifier is published to its own small repo. The code stays in Memora's
`classifier/` folder; this repo only receives copies of it.

Create an empty GitHub repo named `memora-classifier`, then from the **Memora
repo root**:

```bash
git remote add memora-classifier https://github.com/<you>/memora-classifier.git
git subtree split --prefix classifier -b classifier-deploy
git push memora-classifier classifier-deploy:main
```

After changing anything in `classifier/`, commit it in Memora and run the last
two commands again (add `--force` to the push if it complains). Don't edit the
deploy repo directly.

## 2. Install the Maritime CLI and sign in

On Windows, run these in **Git Bash** or **WSL**. The installer is a shell script.

```bash
curl -fsSL https://maritime.sh/install.sh | sh
maritime onboard --json
```

`onboard` prints a `step`:
- `sign_in`: open the `url` it shows and enter the `code`.
- `checkout`: this is the free-trial page that asks for a card (see Costs above).
- `done`: it prints your API key **once**. Copy it into a password manager.

After finishing each step in the browser, run `maritime onboard --wait --json`
until it says `done`. If you signed up by email, click the verification link
first.

Keep the key out of code, git and chats. Set it in your terminal only:

```bash
export MARITIME_API_KEY=mk_...
curl -s https://api.maritime.sh/api/v1/computers -H "Authorization: Bearer $MARITIME_API_KEY"
```

A list (even an empty one) means you're set up.

## 3. Deploy

```bash
maritime create memora-classifier --repo https://github.com/<you>/memora-classifier
```

Pick **2 GB** of memory if it asks. The model needs about 1.2 GB.

Set the secret that locks the API. Make up a long random string and keep it;
the app needs the same value:

```bash
maritime env set memora-classifier MEMORA_API_KEY=<long-random-string> --reload
```

## 4. Check it

```bash
maritime chat memora-classifier "hello"
maritime logs memora-classifier
```

`chat` should answer "Memora classifier is running…". Then open
`https://<its-url>/health` in a browser. The first build takes a few minutes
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
