# Pilot readiness: implementation plan

> **For agentic workers:** use superpowers:executing-plans, task by task. Steps use checkboxes.

**Goal:** finish every front-end part that does not depend on the backend or on an owner decision, so the pilot web app is complete, reachable offline, tested in a browser and ready to connect.

**Architecture:** keep the current shape: screens in `src/features/*` take props only; routes in `src/app/navigation` connect them to repositories. Platform differences go in `name.ts` / `name.web.ts` pairs. Everything stored stays in the per-account database.

**Stack:** Expo SDK 54, React Native 0.81 / react-native-web, React Navigation 6, sql.js, Jest, Playwright, axe-core.

**Spec:** `docs/superpowers/plans/2026-12-23-front-end-completion.md` (owner decisions, rules, checklist) and the Decisions below.

## Global constraints
- Never show data the user did not create, a control that does nothing, or a promise the code does not keep.
- Crisis support is reachable from every screen, including a crash, a lock, an unknown address and no connection. It is never paid.
- Personal text never goes into an address, a log or a notification. A reminder must be safe to show on a locked phone.
- Check at 390, 768 and 1440 px in a real browser, plus tests, before calling a task done.
- New packages only in the versions Expo SDK 54 names. No test skipped. One commit per task.

## Decisions (made by the builder; say so if one is wrong)
1. **Error pages.** A crash page, a not-found page and an offline bar cover every case the app can meet. The mock-ups for 403, 500, maintenance, full-screen offline, loading and "crisis detected" have no situation that shows them, so they are removed (git keeps them).
2. **Reminders** are set and kept on the device: mood check-in, journal, practice, wind-down; each on or off, with a time. All start off. The phone app uses the system's own notifications, also when closed. A browser can only do so while Solace is open, and the page says that. Whatever was missed is waiting in the inbox.
3. **App lock** is a PIN, plus fingerprint or face on phones. It keeps someone who picks up the device out of the app. It is not encryption, and the page says that. Forgotten PIN: sign in again; in the demo, erase.
4. **Name:** "Solace" everywhere people see it. The store identifier `com.freudai.mobile` stays until the owner chooses one, because it cannot change after release.
5. **Staying signed in on the web** is asked at sign-in, and off by default, because people share computers. Without it the session ends with the tab. With it the session is kept in the browser's storage, which any script on the page could read; the site loads no script but its own.
6. **Signed out, nothing personal opens**, whatever the address. Only the demo has a diary without an account.
7. **Plans screen** stays hidden: the pilot is free. "Priority crisis support" is taken off its list now, so it can never ship.

## Not in this plan, and why
| Item | Waiting for |
|---|---|
| Voice session | Owner: browser speech recognition sends audio to Google or Apple. Needs a decision, or transcription in the backend |
| Session summary | Backend: nothing produces one |
| Password reset, email links, consent types, erasing conversations | Backend |
| Reading saved consents: always fails, because the table's `version` is a number and the answer needs text. Until then the app asks again at every sign-in on a new device | Backend |
| A few seconds in which a refresh token may be used again. Reloading the page while new tokens are on their way loses them, and the server then ends every session | Backend |
| The words that open crisis support (`crisisClassifier.ts`) | Clinician |
| Legal texts, practice texts | Lawyer; clinician |
| Prices, store identifier | Owner |

## Review focus
- Clock changes and time zones: a 09:00 reminder stays at 09:00 local time, once a day.
- Two tabs open: one reminder, not two; locking applies to both.
- Storage unavailable (private window, full disk): the app says so and crisis support still works.
- An old service worker must never pin people to an old version.
- Crash inside a dialog: the rest of the app and crisis support still work.

---

### Task 1: Nothing leads to a blank page
**Files:** create `src/app/CrashScreen.tsx`, `src/shared/platform/useIsOnline.ts`, `src/app/navigation/OfflineBar.tsx`, `src/app/navigation/NotFoundRoute.tsx`; modify `App.tsx`, `RootNavigator.tsx`, `linking.ts`, `RepositoryProvider.tsx`, `NotFound404Screen.tsx`; remove the six unused pages and their tests.
**Produces:** `useIsOnline(): boolean`; `CrashScreen({ resetErrorBoundary })`; `withCrashScreen(Component)`; `Repositories.failed: boolean`.
- [x] Tests: a screen that throws shows the crash page with a working 988 link, and "Try again" recovers; a crash in one tab leaves the other tabs working
- [x] Tests: `/no/such/page` shows not-found with a way home and to crisis support; every address in `linking.ts` still resolves
- [x] Tests: the bar shows offline and goes away online; its text is true in demo and in remote mode
- [x] Tests: when the database cannot open, a notice says nothing is being saved
- [x] Build, look at three widths, commit

### Task 2: Reminders and inbox
**Files:** create `src/shared/reminders/reminders.ts` (rules, no I/O), `deliver.ts` + `deliver.web.ts`, `migrations/004_inbox.ts`, `repositories/InboxRepository.ts`, `src/app/ReminderRunner.tsx`, `src/features/notifications/screens/RemindersScreen.tsx`; modify `NotificationsStack`, `ProfileStack`, `DashboardStack`, inbox screen, `personalData.ts`; remove the old notification settings page and primer.
**Produces:**
- `ReminderKind = "mood" | "journal" | "practice" | "sleep"`; `Reminder = { kind; enabled: boolean; hour: number; minute: number }`; `parseReminders(stored): Reminder[]`
- `dueToday(reminders, now): { id: string; kind; dueAt: number }[]`, id `kind:YYYY-MM-DD`
- `InboxRepository = { add(item): Promise<boolean>; list(limit): Promise<Item[]>; markRead(id); markAllRead(); unreadCount() }`; `add` is false when the id exists
- `deliver = { permission(); askPermission(); schedule(reminders); show(kind); cancelAll() }`
- [x] Tests: due exactly at its time, not a minute before; once per day; not on the day it was switched on if the time has passed; right across a clock change
- [x] Tests: skipped when already done today; a second tab adds nothing; notification text names no feeling and no content
- [x] Tests: switching on asks for permission, and says what happens when refused; cancelled on sign-out, erase and account deletion
- [x] Tests: inbox lists, opens the right page, marks read; the bell shows a dot only for unread
- [x] Build, look at three widths with a moved clock, commit

### Task 3: Crisis support that works on a computer
**Files:** modify `CrisisSupportScreen.tsx`, `CrisisStack.tsx`.
- [x] Tests: in a browser, "Call 988" and "Text" also show the number large, selectable, with Copy, because a computer may have nothing to call with; the 988 online chat is offered
- [x] Tests: "Add someone you trust" when there is no contact, "Change" when there is; coming back shows the new one
- [x] Build, look at three widths, commit

### Task 4: App lock
**Files:** create `src/shared/lock/pin.ts`, `src/app/LockProvider.tsx`, `src/features/auth/screens/LockScreen.tsx`, `PinSetupScreen.tsx`; modify `AccountSettingsScreen`, `ProfileStack`, `App.tsx`; remove `FingerprintSetupScreen`.
**Produces:** `hashPin(pin, salt): Promise<string>`; `useLock(): { isLocked; isOn; turnOn(pin); turnOff(pin): Promise<boolean>; unlock(pin): Promise<boolean>; unlockWithBiometrics() }`.
- [x] Tests: locked on start and after 2 minutes away, not after a short switch; nothing of the app is on screen or read aloud while locked
- [x] Tests: wrong PINs are slowed down after 5, also after a reload; the PIN is never stored
- [x] Tests: crisis support opens from the lock without showing anything private; forgotten PIN leads to sign-in, or to erasing in the demo
- [x] Build, look at three widths, commit

### Task 5: Installable, works offline
**Files:** create `public/` (`index.html`, `manifest.json`, `sw.js`, icons), `scripts/build-web.js`, `docs/DEPLOY.md`; modify `app.json`, `package.json`.
- [x] Icons drawn from the existing palette and orb; name "Solace"
- [x] Service worker: files with a hash in the name from cache; the page itself from the network first; nothing from the API ever cached; old caches removed
- [x] Checks in a browser against the production build: install criteria met; opens with the network off; a new version is picked up on the next visit
- [x] `npm run build:web` fails when only one backend address is set; hosting notes with security headers; commit

### Task 6: Dependencies, permissions, dead code
- [x] Compatible security updates (`npm audit fix`, never `--force`); list what remains and whether it reaches users
- [x] Remove unused packages and the camera, Apple sign-in and speech permissions that came with them; remove the unused Supabase code
- [x] "Priority crisis support" off the plans list, with a test
- [x] Full tests, production build, commit

### Task 7: Browser tests and accessibility
**Files:** replace the outdated `tests/*.spec.js` with `tests/web/*.spec.ts`; modify `playwright.config.js`, `ci.yml`.
- [x] Journeys at 390, 768, 1440: sign up to Home; mood; journal; sleep; practice; thought record; chat; reminders; lock; export and erase; crisis from everywhere
- [x] axe on every page at every width: no serious or critical finding; fix what it finds
- [x] Keyboard only: reach and use every control; focus is visible and returns after a dialog; text at 200%
- [x] Runs in CI against the production build in under 5 minutes; commit

### Task 8: Charts that use a wide screen
- [x] Mood and sleep insights and the calendar fill the width at 1440 with readable axes and a text alternative; commit

### Task 9: Final check
- [x] Accounts, chat and crisis against the real backend again. Found there: reading saved consents always fails (the table's `version` is a number, the answer needs text), so the app asks again at each sign-in
- [x] Independent review of the whole branch: 20 findings, all confirmed and fixed; a second look at the fixes found 9 smaller ones, fixed too. The browser tests now also run against a build with accounts
- [x] README and both checklists match what exists; commit
