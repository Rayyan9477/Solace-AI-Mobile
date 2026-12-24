# Front-end completion plan (pilot)

**Goal:** a complete, responsive web app that also runs as a phone app, ready to connect to the Solace backend.

**Owner decisions (2026-12-23):**
- This is a pilot / beta launch. Finish the front end first, connect the backend after.
- Main target is a responsive web app; the phone app follows the same code.
- Mood, journal, sleep and similar data stay on the device.
- Unfinished features stay hidden until they work, but every one of them is to be finished.
- "Quiet Constellations" and the screen book are not in either repository or their history.
  Design baseline is therefore `DESIGN.md`, `prototypes/` (v4.2, 42 screens) and `ui-designs/`.
  Desktop follows `ui-designs/Dashboard/Dashboard.png` (rail, list, detail) in the v4.2 palette.

**Rules for every task**
- Never show data the user did not create. No invented streaks, insights or counts.
- Never show a control that does nothing.
- Crisis support is reachable from everywhere and is never a paid feature.
- Check at 390, 768 and 1440 px in a real browser, plus tests, before calling it done.

## 1. Real storage and honest data
- [x] Web saves mood, journal, sleep, settings (today every web write fails)
- [x] One database per signed-in user, so a shared browser never shows someone else's journal
- [x] Remove invented data: mood calendar, mood insights, journal header and chart, Home bell dot
- [x] Mood faces draw on web; primary buttons match the design

## 2. Responsive shell
- [x] Rail navigation on wide screens, tab bar on phones
- [x] Content column widths; dialogs instead of full-screen modals on wide screens
- [x] Chat: list and conversation side by side on wide screens
- [x] Keyboard focus, page titles, back button

## 3. Everything reachable
- [x] Home links to sleep, breathing, mindfulness, search, notifications
- [x] Emergency contact from settings
- [x] Emergency contact from the crisis screen
- [x] CBT record from chat and profile
- [ ] Session summary (needs the backend; no link to the mock-up)

## 4. Features that are only screens today
- [x] Sleep logging
- [x] Breathing and meditation timers that record sessions
- [x] Soundscapes that play
- [x] CBT thought records saved and listed
- [x] Notifications inbox and reminders
- [ ] Voice session (hidden: a mock-up; waits for the owner's decision on where speech is recognised)
- [x] Settings: name, appearance, export, delete
- [x] Settings: change password, goals, agreements
- [x] App lock: PIN, and fingerprint or face on phones (not yet tried on a phone)
- [x] Error, offline and not-found screens in use
- [ ] Plans screen (hidden: the pilot is free; paid crisis support is off its list)

## 5. Accounts
- [x] Sign up, verify email, forgot and change password, consent, delete account
- [ ] Legal texts (`src/shared/content/legal.ts`) are drafts; approved texts before the pilot
- [ ] Waiting on the backend: password reset, working email links, recording the AI disclosure and
      crisis-contact choices, erasing conversations when an account is deleted
- [x] Onboarding answers saved; no second request for email and password

## 6. Ready to connect
- [x] Production web build, installable, offline shell
- [x] End-to-end suite at three widths; accessibility pass
- [x] Accounts, chat and crisis run against the backend at `1a720d35` (2026-12-24)
- [x] The same again after the pilot-readiness work: 37 of 37 checks
- [ ] The same again once the backend's account changes land
