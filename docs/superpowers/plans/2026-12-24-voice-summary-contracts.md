# Voice, finishing a conversation, and the coming backend: plan

**Goal:** build the two chat features that were still mock-ups, and make the app fit the backend interfaces that are built but not live yet.

**Why not the backend itself:** the backend program (`Rayyan9477/Solace-AI`, branch `claude/sleepy-bell-1va8qc`) has every backend item of the last plan: re-authenticated deletion (WS-08.8), consent versions (WS-14.12, 14.17), the 30-second grace for refresh tokens (WS-08.6) are built and wait to land; password reset (WS-08.18) and erasing conversations (WS-11.18) are planned. Building them twice would only cause conflicts.

## Decisions (made by the builder; say so if one is wrong)
1. **Speech is recognised on the device or not at all.** No audio goes to Google, Apple or us. Where the device cannot do it, there is no microphone button. Replies are read aloud only by voices installed on the device.
2. **Finishing a conversation shows only what is true:** when, how long, what was practised in that time. No invented "what we talked about". What someone wants to keep they write themselves, and it goes into their journal on the device.
3. **Never "well done" after a crisis.** If one was noticed in the conversation, the page starts with crisis support.

## Tasks
- [x] **A. Fit the coming interfaces.** A refresh without an answer is tried once more at once (the server allows the same token for 30 seconds); a refused sign-in offers a new confirmation link, because the server no longer says why; an outdated agreement says to reload
- [ ] **B. Finish a conversation.** "Finish" in the conversation; the page above; mood now (saved as a check-in), a note (saved to the journal), a next step (breathing, thought record, reminder)
- [ ] **C. Voice.** Listen, send, answer, read aloud, listen again; pause; back to typing with everything said still there; the microphone is off as soon as the page is left, covered, locked or crisis support opens; same crisis check and failure handling as typing
- [ ] **D. Check.** Three widths, keyboard, scan, both builds, real backend, independent review, README
