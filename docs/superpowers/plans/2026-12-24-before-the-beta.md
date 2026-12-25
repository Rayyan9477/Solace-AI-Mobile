# Before the beta: implementation plan

**Goal:** nothing is left "for after the pilot", and the app holds up on the worst day someone can have with it.

**Follows:** [Ready to connect](2026-12-24-ready-to-connect.md). Legal texts and tests on real devices wait, by the owner's decision.

## Global constraints
- Diary data stays on the device. Finding a crisis happens on the device, without a model.
- When unsure, offer help: a false alarm costs one press, a miss can cost a life.
- No test is skipped or loosened to pass. Snapshots are read before they are accepted.
- One React Native, one navigation, no package that is not needed.

## Review focus
- "I'm ending it all", misspelled, in capitals, with a curly apostrophe: help opens.
- The session ends while a long message is half written: it is there after signing in, for that person only.
- A first visit on a slow phone: help within a second, usable within six.
- An address opened directly, then Back and Close: never a dead end, also with the new navigation.
- A character or icon that is missing from the smaller fonts: seen by a test and not by a person.

## Tasks

### Task 1: Crisis words
- [x] Every phrase on the list of the last plan is found; its three false alarms are not
- [x] A corpus of at least 200 sentences (needs help / does not), read by the test, with misspellings, slang and short forms
- [x] What the server rates wrongly is still caught, because the app decides for itself first

### Task 2: The first five questions
- [x] No number and no grade for a person: what they said, what may help, and help first when they feel low
- [x] The tile at home says what it is

### Task 3: Help in two presses
- [x] From every page, at every width, at most two presses to a call; measured by a test

### Task 4: Nothing unsent is lost
- [x] A message being written survives the end of a session, leaving the page and coming back. In memory, per account and conversation; gone after signing out
- [x] Added on the way: journal entries and thought records are kept on the device while being written; after a session that ended by itself, back to the same page

### Task 5: Navigation 7
- [x] `@react-navigation/*` 7; `decode-uri-component` and `query-string` leave the app
- [x] Where a page went back with `navigate`, it still goes back

### Task 6: Fast on a slow phone
Measured at 1.6 Mbps, 150 ms and a processor four times slower: usable in about 11 seconds today, six is the target.
Reached on the first visit: the app shows after 3.4 seconds and is usable after 6.9; from the second visit on 1.5.
Before, measured the same way, it was 17.5: the service worker downloaded everything a second time.
- [x] The web app gets fonts with only the characters and icons it shows (about 1.2 MB today)
- [x] No animation library: the few movements use React Native's own
- [x] The database engine starts loading with the app, not after it

### Task 7: Small things left
- [x] A phone app that was deleted and installed again starts signed out
- [x] A page with the licences of the packages in the app
- [x] On a computer Enter sends and Shift+Enter starts a line
- [x] Searching "entry" does not find "White noise"
- [x] `npm audit`: fix what can be fixed without changing Expo. What is left is in the tools that build the app, except `react-native-svg`'s style parser, which the app does not use

### Task 8: The worst day
- [x] Storage full, denied, damaged or slow; server down, slow or answering nonsense; a lost connection in the middle of everything; two windows; a wrong clock. In each: help works, nothing written is lost silently, and the page says what is true

### Task 9: A design of today
Asked for by the owner: easy for everyone, also for people who rarely use an app, and good to look at.
- [x] Review: every page at three widths against the current guidelines (Apple, Material, WCAG 2.2) and what comparable apps do; sources and findings in `docs/DESIGN_REVIEW.md`
- [x] One set of rules for navigation, title bars, rounding, spacing, type and touch sizes, in the theme and not in the pages
- [x] Navigation bar, title bars, cards, buttons, fields and dialogs follow them; every page looked at again

### Task 10: Final check
- [x] Everything of Task 13 in the last plan, on the result of all this: all unit and browser tests, three browser engines, the real backend, both phone bundles, three time zones, an independent review (eight findings, all addressed). Not on real devices, as agreed
