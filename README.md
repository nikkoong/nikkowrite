# nikkoWrite

**A screenwriting app that formats as you type, works offline, and keeps your scripts on your own device.**

Open it at [nikkowrite.vercel.app](https://nikkowrite.vercel.app). There is nothing to install and no account.

![nikkoWrite on a computer, with the scene list on the left and a page of a script on the right](docs/desktop.png)

<img src="docs/phone.png" alt="nikkoWrite on a phone in dark mode" width="280">

## What it does

- Type and press Return. `INT.` starts a scene heading, a name in capitals becomes a character, and what follows is dialogue. The bar at the bottom shows what each line is and changes it with one tap.
- Offers the names and places you have already used.
- Lays pages out the way the PDF will, with a live page count, page breaks and a scene list to jump around in.
- Exports PDF, [Fountain](https://fountain.io), Final Draft (`.fdx`) and print. Imports Fountain, Final Draft and plain text, by button or by dropping a file on the window.
- Find and replace, undo per script, a character and location breakdown, and thirty days to change your mind about a deleted script.
- Light and dark, phone and computer, keyboard and screen reader.

![Finding every "Maya" in a script, in dark mode](docs/find.png)

![The export window: PDF, print, Fountain, Final Draft, copy, and back up everything](docs/export.png)

## Where scripts are kept

In the browser's IndexedDB, on the device you wrote them on. Nothing is uploaded. That also means clearing the site's data removes them, so use **Export → Back up everything** now and then; **Import** reads the backup.

If two tabs are open they stay in step, and the newer copy of each script wins. If the browser refuses to save, the app says so and offers a backup.

## Run it locally

Node 20.19 or later.

```sh
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests
npm run lint
npm run build    # into dist/
```

## Project layout

| file | what it is |
|---|---|
| `components/Workspace.tsx` | The app: editing, keys, saving, dialogs |
| `components/ScriptLine.tsx` | One line of the script |
| `services/library.ts` | Every script, the open one and undo, as one reducer |
| `services/blocks.ts` | What each edit does to a script |
| `services/screenplayRules.ts` | Working out what a line is |
| `services/layout.ts` | Pages: columns, wrapping, page breaks, (MORE) and (CONT'D) |
| `services/pdf.ts` | Writes the PDF, with no library |
| `services/fountainParser.ts`, `exporters.ts`, `fdx.ts` | Reading and writing files |
| `services/storage.ts` | IndexedDB, and merging between tabs |

[ARCHITECTURE.md](ARCHITECTURE.md) explains how these fit together and which rules to keep.

## Limits

- Pages are US Letter.
- The PDF uses the Courier built into every PDF reader, which covers Western European languages. For other alphabets the app opens the print window, where you can save as PDF.
- Fountain notes, sections, synopses and comments are left out on import, and the app tells you how many.
- Dual dialogue is read as two ordinary speeches.

## Deploying

Vercel builds `main` on every push. It is a static site, so any host that serves `dist/` will do.

## Credits

Set in [Courier Prime](https://quoteunquoteapps.com/courierprime/) by Alan Dague-Greene. Icons by [Lucide](https://lucide.dev). MIT licensed; see [LICENSE](LICENSE).
