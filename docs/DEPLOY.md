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
every environment needs its own build. They are public; never put a secret in an
`EXPO_PUBLIC_` variable.

The result is `dist/` (the site) and `dist-headers.json` (the headers it needs).

## What the host has to do

1. Serve `dist/` over HTTPS at the root of its own address. The app lock, offline
   use and notifications do not work over plain HTTP.
2. Answer every address that is not a file with `index.html` and status 200.
   Answer a missing `.js` or `.wasm` file with 404, not with the page.
3. Send the headers in `dist-headers.json`. `connect-src` in it lists the two
   servers, so build and headers belong together.
4. Compress `.js`, `.wasm`, `.ttf` and `.json`. It makes them about a third of the size.
5. Keep the files of the last few versions for a day: a page opened before an
   update may still ask for them.

`npm run serve:web` does 1 to 3 on this computer, for checking a build.

## What the servers have to do

- Allow the site's address in `CORS_ALLOWED_ORIGINS`.
- Use it as the address in emails: they link to `/verify-email` and `/reset-password`.

## Updates

A new version is there on the next visit; the page always comes from the network
when there is one. What people saved on their device is kept.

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
