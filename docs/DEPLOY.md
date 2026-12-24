# Putting the web app online

## Build

For the pilot, with the addresses of both servers:

```bash
EXPO_PUBLIC_SOLACE_USER_SERVICE_URL=https://users.example.com \
EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL=https://chat.example.com \
npm run build:web
```

The demo, which has no accounts and answers from a script:

```bash
npm run build:web -- --demo
```

Without either, the build stops. The addresses are part of the built files, so
every environment needs its own build. Set them in the shell, as above, or in the
settings of your build service: this command does not read `.env.local`. They are public; never put a secret in an
`EXPO_PUBLIC_` variable.

Two more variables are optional. The build says so when they are missing:

| Variable | What it does |
|---|---|
| `EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL` | Shown under Profile as "Questions and feedback", and for reporting a reply |
| `EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL` | Gets a POST when something breaks, see below |

The result is `dist/` (the site) and `dist-headers.json` (the headers it needs),
and the same as settings for two hosts:

- **Vercel:** `npx vercel deploy dist --prod`. It reads `dist/vercel.json`. Written
  after its documentation and not tried on an account yet: check the four points
  below after the first deployment.
- **nginx:** put `dist/` and `dist-nginx.conf` on the server and include the
  second in the site's `server` block; its first lines show how. Checked with nginx.

## What the host has to do

1. Serve `dist/` over HTTPS at the root of its own address. The app lock, offline
   use and notifications do not work over plain HTTP.
2. Answer every address that is not a file with `index.html` and status 200.
   Answer a missing `.js` or `.wasm` file with 404, not with the page.
3. Send the headers in `dist-headers.json`. `connect-src` in it lists the two
   servers, so build and headers belong together.
4. Compress `.js`, `.wasm` and `.json`. It makes them about a third of the size.
   Fonts (`.woff2`) are compressed already.
5. Keep the files of the last few versions for a day: a page opened before an
   update may still ask for them.

`npm run serve:web` does 2 and 3 on this computer, at http://localhost:8090, for
checking a build. It has no HTTPS and does not compress.

## What the servers have to do

- Allow the site's address in `CORS_ALLOWED_ORIGINS`.
- Use it as the address in emails: they link to `/verify-email` and `/reset-password`.
  In the user service that is `USER_SERVICE_FRONTEND_URL`.

## Updates

A new version is there on the next visit; the page always comes from the network
when there is one. What people saved on their device is kept.

**Going back** to the version before works the same way, and people get it on
their next visit. Vercel: "Instant Rollback" on the project page. nginx: keep each
version in its own folder and point the link `current` to the one before. Only a
version that changed the database (`src/shared/data/migrations/`) must not be
taken back; repair it forward.

## Telling people something

Change `status.json` on the host, next to `index.html`. On Vercel files cannot be
changed in place: edit `dist/status.json` and deploy the folder again. Every new
build starts with an empty one.

```json
{ "message": "Chat is off tonight from 22:00 to 23:00. Everything else works." }
```

It shows above every page within ten minutes (up to 300 characters), also where the app opened from its
saved copy. Empty it to take it away. Phone apps do not read it.

## When something breaks

With `EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL` set, the app sends up to ten reports
per visit there, as JSON in a plain-text POST, without waiting for an answer:

```json
{ "app": "solace", "version": "2.1.0", "platform": "web", "operation": "mood.create",
  "kind": "TypeError", "places": ["/_expo/static/js/web/index-0a1b.js:12:3456"] }
```

Error messages are left out because they can quote what someone wrote. Wrong
passwords, lost connections and anything about a crisis are not reported. The
receiver still sees an internet address, so the privacy policy has to name it.

## Before inviting anyone

- [ ] Approved texts in `src/shared/content/legal.ts`
- [ ] `/crisis` opens signed out, and offline after one visit
- [ ] Sign-up, consent, a conversation and deleting the account work against the real servers
- [ ] The page does not say "Demo mode" anywhere

## Known warnings from `npm audit`

As of 2026-12-24 none is critical. What is left sits in tools that build the app
(`tar`, `postcss`, `image-size`, `minimatch`, `domutils`) and never reaches users,
except `decode-uri-component`, which reads addresses: links that could trigger it
are dropped in `src/app/navigation/linking.ts`. The rest goes away with the next
Expo SDK and React Navigation 7.
