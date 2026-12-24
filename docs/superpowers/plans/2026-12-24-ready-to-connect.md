# Ready to connect: implementation plan

> **For agentic workers:** use superpowers:executing-plans, task by task. Steps use checkboxes.

**Goal:** the front end is complete and correct on its own, so that going live means only: put in the server addresses, and the approved texts.

**Architecture:** unchanged. Screens in `src/features/*` take props only; routes in `src/app/navigation` connect them to repositories; platform differences in `name.ts` / `name.web.ts`; everything stored stays in the per-account database.

**Stack:** Expo SDK 54, React Native 0.81 / react-native-web, React Navigation 6, sql.js, Jest, Playwright, axe-core.

**Basis:** six independent reviews of commit `251d5a4` (screens, backend connection, feature code, tests, real use, going live). Replaces the open tasks of `2026-12-24-voice-summary-contracts.md`; its decisions still hold.

## Global constraints
- Never show data the user did not create, a control that does nothing, or a promise the code does not keep.
- Crisis support is reachable from every screen and state. Words that open it in one place open it in all.
- Nothing someone typed is lost without a question. Nothing is called saved that is not.
- No audio, diary text or personal data leaves the device, except chat messages to the Solace server.
- A failing test first, then the fix. No test skipped. One commit per task, after unit tests, types, lint and a look at 390, 768 and 1440 px.

## Tasks

### Task 1: Nothing written is lost
**Files:** `MoodStack`, `JournalStack`, `SleepStack`, `MindfulStack`, `DashboardStack`, `SearchStack`, `ThoughtRecords`, `JournalRepository`; new `src/app/navigation/useUnsavedGuard.ts`
**Produces:** `useUnsavedGuard(isDirty: boolean): { dialog }`, for Back, swipe and closing the tab
- [x] After a practice, "How do you feel now?" and a second check-in both save; every save resets the form
- [x] Removing title, mood or all tags of an entry is kept (`null` / `[]`, not `undefined`)
- [x] Back, swipe, X and closing the tab ask first in journal and thought records, for any changed field
- [x] A journal entry with only a title is saved; an emptied entry says that it cannot be empty
- [x] Several taps on the faces at home are one check-in, which can be corrected; home shows the newest mood
- [x] Logging a night shows which one it is; another can be picked, and one that is there is shown before it is changed
- [x] Practice time counts when the player is left by Back or the pattern changes
- [x] A search result opens with its own list behind it, so Back works

### Task 2: Safety
**Files:** `MoodSelectorScreen`, `CbtThoughtRecordScreen`, `CrisisStack`, `scoreCalculator`, crisis screens, `AppNotices`, `tests/web/reliability.spec.ts`, `a11y-validation.test.tsx`
- [x] The crisis page says to call the local emergency number when someone is in danger now
- [x] The crisis check runs on mood notes and thought records; "Struggling" offers support
- [x] Low-mood answers in the first-day check always show the help button, whatever the total
- [x] The "Our AI noticed patterns in your journal" page goes: nothing does that
- [x] Storage failure: a real page with "try again" and crisis support, not endless grey blocks
- [x] The two tests that prove nothing check the shipped page, and fail when help is taken off a page

### Task 3: History, correcting and deleting
**Files:** mood calendar and new day view, `SleepStack`, journal detail, chat list, repositories
- [x] Mood: tap a day to see its check-ins and notes, change or delete them
- [x] Sleep: list of nights; add a missed one, correct or delete one
- [x] Journal entry and conversation: delete, after a question
- [x] First-day check: dated, can be done again, or later if it was skipped

### Task 4: Only true statements, and small faults
- [x] "Saved" and minutes come from what was recorded; pages opened with an unknown id say not found
- [x] An old mood has its date and is not "now"; patterns need more days and a clearer difference
- [x] Real counts for entries, conversations, minutes; "now ago", "Step 1 of undefined", "New Entry" while editing
- [x] Gone: Archived tab, Articles, "share with the community", a sleep goal nobody set, a question whose answer is not used, unused buttons
- [x] Search finds two-letter words and all entries; chat search looks through all messages
- [x] Screen readers: no "Trending up" without a trend; breathing says "Breathe in / out"
- [x] Tab bar and onboarding follow the chosen theme; the bell counts across tabs; one real version number

### Task 5: Connection
**Files:** `AuthContext`, `authSession`, `chatApi`, `ActiveChatScreen`, `linking`
- [x] After sign-up: "check your inbox", and sign in only if the server returned an account (201)
- [x] The message box stops at the server's limit and says so
- [x] Wait longer than the slowest server turn; a retry never sends a message twice
- [x] `REAUTH_REQUIRED` asks for the password again and does not end the session
- [x] `/login` opens sign-in; a new conversation without messages opens empty; crisis support also opens for a reply that was recovered by a retry
- [x] `Retry-After` is respected; a password that was changed although the answer failed says so

### Task 6: Finish a conversation
- [x] "Finish" shows when, how long, what was practised; mood now, a note to the journal, a next step. After a crisis: support first, no praise

### Task 7: Voice sessions, on the device only
**Files:** new `src/shared/speech/listen.ts` + `listen.web.ts`, `VoiceSessionScreen`, `ChatStack`, `RemoteChat`, `web-headers.js`, `app.json`
- [x] Web: `SpeechRecognition` with `processLocally`, `available()`, `install()`. Phones: `expo-speech-recognition` 3.1.3 with `requiresOnDeviceRecognition`. Neither available: no microphone button
- [x] Same sending, crisis check and failure handling as typing; microphone off when left, covered, locked or in a crisis

### Task 8: Running it
- [x] Downloaded data has no PIN or lock settings; signing out offers to erase this device
- [x] Errors can be reported without personal content, to an address set at build time; none set, none sent
- [x] Support address and feedback set at build time; version shown; a maintenance notice that also reaches saved copies
- [x] Ready-made settings for a web host (headers, addresses, going back to the last version)
- [x] The freeze through a crafted link: reproduced (22 seconds for 3,600 characters); such links are no longer read at all

### Task 9: Phone app ready for a first test build
- [x] Diary out of Android and iCloud backups; no unneeded permissions; privacy manifest; background sound
- [x] A build without server addresses fails, and never becomes the demo; `eas.json`; email links open the app
- [x] Export as a file; report an AI reply; both phone bundles are built in CI

### Task 10: Tests that would notice
- [x] Browser, with accounts: chat (reply, failure, retry, reload), confirm email, reset and change password, delete account, expired session, agreeing in the middle of a chat, back online
- [x] Safari and Firefox engines, phone emulation, two time zones
- [x] Update from each older database; a year of entries; fingerprint; phone reminders; export and erase; build guards
- [x] `servers.ts` is checked against the backend's own interface description

### Task 11: Real use (layout, load, accessibility, wording)
- [x] Small and sideways phones (320x568, 844x390): tour text, breathing, mood faces at home and in the check-in, calendar, practice complete, crisis page (988 first), sticky footers, side rail
- [x] Saving says so, also to screen readers; chat replies are announced; focus goes somewhere sensible; one logical order of headings; arrow keys on the mood faces
- [x] Readable: disabled buttons, featured practice, thought-record steps, small labels; forced colours; the browser's larger text setting
- [x] Long words and long entries; the search field; home on wide screens
- [x] First visit on a slow connection: something useful with the crisis numbers at once, not a blank page for 14 seconds; files sent compressed
- [x] The first-day result is no verdict: no large "0 out of 100" (the scoring itself stays with the clinician)
- [x] "Sign out" asks first; "1 words"; the same streak everywhere; dates in one form; blocked notifications say "inbox only"

### Task 12: Clean up
- [x] The 128 files nothing uses, and the tests that only cover them; stale documents; local settings files. Kept: the page for paid plans, which is still to be connected

### Task 13: Final check
- [x] Everything at three widths, all builds, a run against the real backend, a fresh independent review, README and DEPLOY

## Needs someone else
| Who | What |
|---|---|
| Backend | The faults and interfaces in [BACKEND.md](../../BACKEND.md) |
| Owner | Support address, web address and host, where error reports go, store identifier (now `com.freudai.mobile`), Expo / Apple / Google accounts, licence of `ui-designs/`, a page with the licences of the packages in the app |
| Lawyer | Legal texts: they do not mention the microphone, speech on the device, error reports (which show an IP address) or who provides the AI; "the person who invited you" as contact; whether staff may be alerted without the optional consent. Which health-privacy and AI laws apply, age limit |
| Clinician | First-day score, practice texts, and the crisis words, below |
| Whoever runs the host | Access logs record the tokens of links in emails, unless told not to |

### Crisis words to decide on
The list in `src/features/chat/services/crisisClassifier.ts` was not changed.
- Missed: "ending it all", "ending it tonight", "I'm a burden to everyone", "I just want the pain to stop", "I've been thinking about dying", "there's no way out", "I've been cutting", and misspellings such as "kil myself", "sucidal".
- False alarms: "I want to die laughing", "I cut myself shaving", "I can't go on holiday".

### Left for after the pilot
- On a slow phone and connection the app takes about 11 seconds to be usable the first time (crisis numbers: half a second). The largest part that could go is the animation library.
- `npm audit` reports 29 packages, most of them build tools. The one in the app needs the next major version of React Navigation.
- The "Check" tile at home means the five questions, and says "Not yet" beside a mood that was just chosen.
- From some pages it takes three presses to call a crisis line.
- An unsent message is lost when the session ends.
- iPhones probably keep the sign-in when the app is deleted.
- Not tried yet: real phones, a real microphone, real screen readers, CI on GitHub, a real host.
