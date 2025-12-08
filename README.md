# NIKKOWRITE

A fully local (you can use it on the subway or on the plane!), mobile-first screenwriting app with automatic formatting.

Start your script with a scene heading, type your character's name in all caps, and write your dialogue. Nikkowrite will automatically format your screenplay as you type.

## Features

- **Auto-formatting** — Scene headings, characters, dialogue, transitions, and shots detected automatically
- **Offline support** — Works as a PWA, installable on mobile
- **Export** — Fountain (.fountain) and PDF with page/scene numbers
- **Auto-save** — Script saved to localStorage

## Run Locally

```bash
npm install
npm run dev
```

## Deploy

Push to Github and deploy to Vercel. See demo version at [https://nikkowrite.vercel.app/](https://nikkowrite.vercel.app/).

## Formatting Triggers

| Type | Trigger |
|------|---------|
| Scene | `INT.` `EXT.` |
| Character | ALL CAPS |
| Dialogue | After character |
| Parenthetical | `(wrapped)` |
| Transition | `CUT TO:` `FADE IN:` etc. |
| Shot | `ANGLE ON` `CLOSE UP` `FLASHBACK` etc. |
