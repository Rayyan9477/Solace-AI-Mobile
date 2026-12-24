# Solace

A companion for mental health: mood, journal, sleep, short practices and a
conversation with an AI that knows when to point to people. It is a web app
that works on phones, tablets and computers, can be installed and opens
offline. The same code runs as a phone app.

![Expo](https://img.shields.io/badge/Expo-54.x-000020?logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.81.5-61dafb?logo=react)
![React](https://img.shields.io/badge/React-19.1.0-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-3178c6?logo=typescript)
![Jest](https://img.shields.io/badge/Tests-Jest%20%2B%20Playwright-99425b)

## Try it

Node.js 20.19.4 or newer.

```bash
npm install --legacy-peer-deps
```

```bash
npm run web
```

Without further settings this is the **demo**: no accounts, scripted replies,
everything stays in the browser, and the page says so. To use the real backend,
copy `.env.example` to `.env.local`, take the `#` off the two server address lines and
set them. This is for `npm run web` and the phone commands; the production build
below does not read that file.

`npm run android` and `npm run ios` start the phone app; they need Android
Studio or Xcode.

## What is there

| Part | What it does | Where its data lives |
|---|---|---|
| Accounts | Sign up, consent, email links, passwords, deletion | Backend |
| Conversation | Chat with history, thought records | Backend; thought records on the device |
| Mood | Check-in, calendar, patterns in the person's own entries | Device |
| Journal | Entries, tags, search | Device |
| Sleep | Nights, averages, charts | Device |
| Practices | Breathing, guided practices, sounds | Device |
| Reminders | At a chosen time, with an inbox | Device |
| Crisis support | 988, text, chat, a trusted person. Works signed out, locked, offline and after a crash | Built in |
| App lock | PIN, and fingerprint or face on phones | Device |

Hidden until it is finished: paid plans.
What is still waited for, and from whom, is at the end of
[the plan](docs/superpowers/plans/2026-12-24-ready-to-connect.md).

## How it is built

```text
App.tsx               providers, crash page
src/app/              sign-in state, app lock, reminders, navigation
src/features/*/       screens; they take props and know nothing about storage
src/shared/data/      database, migrations, one repository per kind of data
src/shared/services/  backend client
src/shared/           design tokens, components, content, helpers
public/               page shell, service worker, icons
scripts/              production build, local server, icons
tests/web/            browser tests
```

- Routes in `src/app/navigation/stacks` load data and hand it to screens.
- Everything on the device is SQLite: the system's on phones, sql.js kept in
  IndexedDB in browsers. Every account has its own database.
- `name.web.ts` replaces `name.ts` in browsers.

Which screens someone sees is decided in `RootNavigator`: signed out, then
consent, then setting up, then the app. Crisis support is outside of all that.

## Rules worth keeping

- Never show data the person did not create, or a control that does nothing.
- Crisis support is reachable from every screen, and never paid.
- What people write never goes into an address, a log or a notification.
- React Native for the web ignores `accessibilityState` and
  `accessibilityValue`: use `a11yState` and `a11yValue` from `src/shared/utils/a11y.ts`.
- Colours, sizes and fonts come from `src/shared/theme`.

## Checks

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test
```

The browser tests run against two builds, the demo at 390, 768 and 1440 pixels
and one with accounts against imitated servers:

```bash
npm run build:web -- --demo && npm run build:web -- --test-accounts && npm run test:web
```

Install the browser once with `npx playwright install chromium`. CI runs all
four on `main` and on pull requests to it, and also the dates in other time zones
(`npm run test:zones`), the settings of the phone apps (`npm run check:phones`)
and the main steps in Firefox and WebKit (`npm run test:engines`, after a demo
build).

## Putting it online

See [docs/DEPLOY.md](docs/DEPLOY.md).

## More

- [Ready to connect](docs/superpowers/plans/2026-12-24-ready-to-connect.md): what was done and what others still have to do
- [Which documents are current](docs/README.md)
- [DESIGN.md](DESIGN.md) and `prototypes/`: the look
- Older notes in `docs/` and [PROJECT.md](PROJECT.md) describe earlier versions

## Safety Notice

This app may surface mental health content, but it is not a substitute for emergency medical care.

If a user is in immediate danger, direct them to local emergency services or a qualified crisis hotline in their region.

## License

No explicit license file is currently present in the repository root.

If this project is intended for open-source distribution, add a `LICENSE` file and a `license` field in `package.json`.
