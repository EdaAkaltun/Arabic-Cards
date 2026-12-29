# Adding audio to your cards

Every card can play audio. When a card has more than one source, the app uses the best one:

1. **Your own recording** (best)
2. **Generated voice files** (good, and quick to make in bulk)
3. **The browser's built-in voice** (fallback, quality varies)

## Option 1: Record real people (best for you)

You have something most learners don't: Egyptian family and Kuwaiti friends. Real voices teach the actual accent and rhythm you'll hear.

The app has a **Record session** screen built for this:

1. Pick a filter, for example *theme: greetings · variety: Egyptian · no audio yet*.
2. Hand your phone or laptop to a family member. The screen shows the Arabic, transliteration and English in large text.
3. They tap record, say it naturally, then tap Next. Each recording plays back right away so you can redo it.
4. Do the same with a Kuwaiti friend using *variety: Kuwaiti*.

Tips:
- Ask them to say it **the way they'd really say it**, not "properly". If they'd use a different word, tap Edit and change the card. That correction is worth a lot.
- Record somewhere quiet, 15–20 phrases per session. About 10 minutes is enough before people get tired.
- Start with priority 1 cards (around 600). Those are the ones you'll meet first anyway.
- Recordings are saved in your browser. Use **Settings → Export backup** regularly so you don't lose them.

## Option 2: Generate voices for every card (Azure text-to-speech)

Microsoft Azure has neural voices for both dialects:

| Variety | Voices |
|---|---|
| Egyptian | `ar-EG-SalmaNeural` (female), `ar-EG-ShakirNeural` (male) |
| Kuwaiti | `ar-KW-NouraNeural` (female), `ar-KW-FahedNeural` (male) |
| MSA | `ar-SA-ZariyahNeural` / `ar-SA-HamedNeural` |

The project includes a script (built in Phase 5) that creates an mp3 for every card in one go:

1. Create a free Azure account and a **Speech** resource in the Azure portal. Copy its **key** and **region**.
2. In the project folder, create a file called `.env` containing:
   ```
   AZURE_SPEECH_KEY=your-key-here
   AZURE_SPEECH_REGION=your-region-here
   ```
   This file stays on your computer and is never uploaded (it's listed in `.gitignore`). Don't paste the key into chats.
3. Run `node scripts/generate-tts.mjs`. It skips cards that already have audio, so you can run it again after adding words.

Be aware:
- Azure's free tier includes a monthly allowance of characters, which should cover this list. Check current pricing on Azure's site before running it.
- Generated dialect audio is good but not perfect. The voices sometimes read dialect spellings in a more standard way. Treat it as a placeholder and replace important cards with real recordings over time.

## Option 3: Built-in browser voices (zero setup)

If a card has no audio, the app tries your browser's own Arabic voice. Chrome on Android and Edge often have one; Safari varies. It's usually closer to MSA than to Egyptian or Kuwaiti, so use it only as a last resort.

## Option 4: Audio from Forvo

forvo.com has native-speaker pronunciations of single words, often tagged by country. It's fine for checking how one word sounds. Downloads are for personal use under Forvo's terms, so don't bulk-download them.
