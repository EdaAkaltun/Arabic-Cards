# Cards

A flashcard app for learning spoken **Egyptian** and **Kuwaiti** Arabic (with optional MSA). Every card teaches both dialects side by side: Egyptian on the left, Kuwaiti on the right.

**[Open Cards](https://edaakaltun.github.io/Cards/)**

| 1. See and hear | 2. Pick the meaning | 3. Say it |
|---|---|---|
| ![Step 1 of a mini-lesson: a picture of water, with the Egyptian word mayya and the Kuwaiti word maay](docs/screenshots/see.png) | ![Step 2: choosing what the word means from coffee, juice, water and without sugar](docs/screenshots/pick.png) | ![Step 3: the answer for water, with the buttons Again, Hard, Good and Easy](docs/screenshots/say.png) |

![The Today screen on a computer: a new card for the word man, and today's progress on the right](docs/screenshots/desktop.png)

- **At most 10 new cards a day**
- **New cards only unlock after that day's reviews are done**
- The study day starts at 4 am, so late-night study counts for the day before
- Scheduling with FSRS (Again / Hard / Good / Easy)
- Dark glass design; pick your own main colour and the accent follows as its complement

Built with Vite, React, TypeScript, Tailwind CSS, Motion, Dexie (IndexedDB) and ts-fsrs.

## How you learn

This app teaches everyday **spoken** Arabic, Egyptian and Kuwaiti side by side. The method is **spaced repetition with active recall**: you say the Arabic from memory, and each word comes back just before you would forget it.

1. **Meet the word.** A new card is a mini-lesson in three steps: see and hear it, pick its meaning from four options, then say it yourself. If you pick the wrong meaning, the card comes back once more in the same session.
2. **Say it out loud.** The card shows the English and, for most words, a picture. You say the Arabic before you look at the answer. Trying to remember is what makes the word stick.
3. **Rate yourself.** Choose Again, Hard, Good or Easy.
4. **See it again at the right time.** A scheduler called FSRS uses your ratings to plan the next review. Words you know well come back after longer and longer gaps, and hard words come back sooner. It aims for you to remember about 9 out of 10 cards at each review.

### What keeps it manageable

- **At most 10 new cards a day,** and only after that day's reviews are done.
- **Useful words first.** Priority 1 words come before the rest, and the themes take turns.
- **Two dialects on one card.** You see where Egyptian and Kuwaiti match and where they differ. You can also practise just one.
- **Pictures** link the word to its meaning. They are ARASAAC pictograms, made for language learning.
- **Formal Arabic (MSA)** is a small extra line that you can switch off.

You can switch the direction in Settings to hear or read the Arabic first and recall the meaning.

### Planned, not built yet

- Mark words you already know, so you can skip them
- Listening and typing reviews
- 24 short stories in Egyptian and Kuwaiti
- Recordings by family and friends, and comparing your pronunciation with theirs
- A daily reminder

## Run it

1. Install **Node.js** 24 or newer from nodejs.org.
2. Open a terminal in this folder.
3. The first time only: `npm install`
4. Start it: `npm run dev`
5. Open **http://localhost:5173**. Leave the terminal open while you study.

Progress is saved in the browser on that device.

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for local use |
| `npm test` | Run the unit tests for the daily rules and sync |
| `npm run typecheck` | Check the TypeScript |
| `npm run build` | Build the site into `dist/` |
| `npm run build:pages` | Build the site into `dist/` for GitHub Pages |
| `npm run format` | Tidy the code layout with Prettier |

## Sync between devices

The site runs as a Cloudflare Worker (`wrangler.jsonc`): it serves the app and a small sync API (`worker/index.ts`) backed by a D1 database. Each device keeps working offline from its own storage; answers, new-card introductions and settings are sent to the server and merged, and cards are rebuilt from the combined answer log.

- **Accounts:** the admin adds each person's email in Cloudflare Access (no sign-up, no passwords). Each signs in with an email code and has their own progress; Settings shows who is signed in, with Sign out.
- Sync only switches on when the site is behind **Cloudflare Access** and `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are filled in `wrangler.jsonc`. Without them the app works on each device separately.
- New cards are only offered after a successful sync in the last 5 minutes, so the 10-a-day limit counts every device. Reviews always work offline.
- Status shows at the bottom of the sidebar (top right on phones): Synced, Syncing…, Offline.
- **Without sync:** in Settings, **Download progress** saves your answers and settings as a file, and **Load progress** on another device replaces the progress there with that file.
- To test sync locally: `npm run build`, then `npx wrangler dev` (uses `.dev.vars` with `SYNC_DEV=1`), and `npm run dev` in a second terminal.

## GitHub Pages

The app also runs on GitHub Pages. Nothing is published until you start it yourself:

1. In the repository on GitHub, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions > Publish to GitHub Pages** and press **Run workflow**. The button appears once `.github/workflows/pages.yml` is on the `main` branch.

Good to know:

- A private repository needs a paid GitHub plan to use Pages.
- The page itself is public, even if the repository is private.
- There is no sync on GitHub Pages. Progress stays in that browser and does not carry over from the Cloudflare address. To move your progress to another device or address, use **Download progress** and **Load progress** in Settings.

## Keyboard

**Space** shows the answer, **1–4** rate it, **P** plays the audio.

## Word lists

`data/*.csv` holds **1,920 words and phrases** in 52 themes, each with Egyptian, Kuwaiti and MSA forms plus transliteration. The theme comes from the file name (`06a_fruits.csv` → Fruits).

| Group | Themes |
|---|---|
| People & basics | Greetings & social · Pronouns · Family · People & jobs · Questions · Where things are · Linking & filler words |
| Verbs | Basic · Moving & daily · Talking & thinking · Going out & social · Hands-on |
| Numbers & time | Numbers 0 to 10 · Numbers 11 and up · Days, months & holidays · Time |
| Food | Fruits · Vegetables · Drinks · Food basics · Meals & cooking · Restaurant & eating out |
| Home | House & rooms · Furniture · Home tech · Bathroom & cleaning · Everyday things · Daily routine · Kitchen utensils · Kitchen appliances |
| Out & about | Places in town · Transport & driving · Asking directions · Travel |
| Describing | Describing things · Describing people · Body · Health & doctor · Feelings & love |
| Work & money | Money & paying · Work & office · School & learning Arabic |
| Phrases | Commands & requests · I want, I can, I know · God phrases & blessings · Opinions & agreeing · Reactions & small talk |
| World | Weather & seasons · Nature & animals · Colours & metals · Clothes & accessories · Shopping & bargaining |

Verbs come as everyday phrases, four cards per verb: *I'll …* (future), *you'll …* (future, to a man), *he …* (past) and *she …* (present). The dictionary form (past - present) is in the notes of the *I'll* card.

Columns: `id, priority, en, eg_ar, eg_tr, kw_ar, kw_tr, msa_ar, msa_tr, type, notes`. Fields never contain commas.

- **Priority:** 685 entries are priority 1 (learn first), 885 priority 2 and 350 priority 3.
- **IDs never change.** To add words, add rows with a new unique `id`; the app picks them up on the next start. Cards you've edited in the app are never overwritten.

**Transliteration:** `2` = ء · `3` = ع · `7` = ح · `kh` = خ · `gh` = غ · `sh` = ش · `q` = ق · `ch` = Kuwaiti چ · `g` = hard g · doubled vowels are long.

**A note on accuracy:** dialects vary by family, region and generation, and there is no standard spelling (Kuwaiti especially). Treat the lists as a starting point and edit cards to match how your family and friends speak. The `notes` column flags important differences, such as Kuwaiti 3eesh = rice but Egyptian 3eesh = bread.

## Audio

See `AUDIO.md`.

## Licence

The code is under the MIT licence, see [LICENSE](LICENSE). The ARASAAC pictograms are not covered by it, also where they appear in the screenshots. They keep their own licence, Creative Commons BY-NC-SA: credit is required and commercial use is not allowed.

## Credits

Pictographic symbols used are the property of the Government of Aragón and have been created by Sergio Palao for ARASAAC (https://arasaac.org), that distribute them under Creative Commons License BY-NC-SA. This app is personal and non-commercial.
