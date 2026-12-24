# Building the phone apps

The same code as the web app. Nothing here has run on a real phone yet; the
settings of both apps and their code are checked in CI (`npm run check:phones`,
`npx expo export --platform ios --platform android`).

## Once

1. An Expo account, an Apple developer account and a Google Play account.
2. Decide the identifier. `com.freudai.mobile` in `app.json` is from an earlier
   name, and cannot be changed after the first release in a store.
3. `npx eas-cli init`, and put the project id it prints into `app.json`:
   `"extra": { "eas": { "projectId": "…" } }`.
4. On expo.dev, set for the environments *preview* and *production*:

   | Variable | |
   |---|---|
   | `EXPO_PUBLIC_SOLACE_USER_SERVICE_URL` | needed |
   | `EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL` | needed |
   | `EXPO_PUBLIC_SOLACE_WEB_URL` | the web app; links in emails then open the phone app |
   | `EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL` | needed for the stores: a reply can be reported |
   | `EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL` | optional |

## Building

```bash
npx eas-cli build --profile pilot --platform all
```

An iPhone installs such a build only if it was registered before the build was
made: `npx eas-cli device:create`, once for each tester.

| Profile | What it is |
|---|---|
| `demo` | Without accounts, answers from a script. Says so on its pages |
| `pilot` | With accounts, installed through a link |
| `production` | With accounts, for the stores |

`pilot` and `production` stop when a server address is missing. The demo is only
built when it is asked for.

## Links in emails

The web app has to say which phone app may open its links. Build it with these
two, and it writes the files into `dist/.well-known/`:

- `SOLACE_APPLE_TEAM_ID`: ten characters, from the Apple developer account
- `SOLACE_ANDROID_CERT_SHA256`: from Play Console, App integrity

## To try on real phones first

- [ ] Speaking instead of typing: the text appears, the answer is read aloud, and
      it can be heard at a normal volume after the microphone was on
- [ ] In flight mode speaking still works (it must not need a connection)
- [ ] A reminder arrives with the app closed, and after a restart of the phone
- [ ] Sounds go on with the screen off
- [ ] Fingerprint or face unlocks; the app is hidden in the app switcher
- [ ] Calls and texts to 988 open
- [ ] Export opens the share sheet, and the file arrives
- [ ] With the largest text size of the phone

## For the store forms

The privacy manifest in `app.json` lists email address, name, account number,
health, other content (conversations) and diagnostic data, all for the app to
work and none for tracking. The diary, moods and sleep stay on the phone and out
of backups. The privacy policy and these forms have to say the same.
