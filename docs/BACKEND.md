# What the app needs from the backend

Found on 2026-12-24 by running this app against the services on `main` of the
backend repository, and by reading their code. The app already handles both what
`main` answers today and what is listed here. `npm test` compares the interface
descriptions in `tests/contracts/` with what the app uses. Interfaces that are
still to come are listed in the test; take each out once it is there.

## Faults today

| Where | What happens | How it was found |
|---|---|---|
| `GET /users/me/consent` | 500 as soon as one consent is saved: the integer lock column `version` is read as the version of the text. People agree again on every new device | run |
| Email for confirming an address | The link has no `user_id`, and `verify-email` requires it, so the link cannot work | code |
| `POST /auth/refresh` | Never extends the session: it ends 60 minutes after signing in, also with "Stay signed in" | code |
| 429 of the user service | No CORS header, so browsers see "no connection" and never `Retry-After`. Behind a proxy, everyone shares one limit | run |
| Orchestrator | Takes the token of a deleted account for up to 15 minutes | run |
| "I feel like ending it all" | Answered with `risk_level: NONE` | run |

## Interfaces

User service, under `/api/v1`:

| Call | Answer |
|---|---|
| `GET /users/me/consent` | 200 `[{consent_id, user_id, consent_type, granted, version, granted_at, ip_address}]`, `version` as text |
| `POST /users/me/consent` `{consent_type, granted, version: "1.0"}` | Also for `ai_companion_disclosure` and `crisis_contact` (400 today); `CONSENT_VERSION_MISMATCH` for an old text |
| `POST /auth/register` | 202 `{status: "accepted"}`, and an email that arrives |
| `POST /auth/verify-email` `{token, user_id?}` | Works with the token alone, or the link carries `user_id` |
| `POST /auth/password/forgot` `{email}` | 202, whether the address is known or not (404 today) |
| `POST /auth/password/reset` `{token, new_password}` | 200, or 400 `INVALID_RESET_TOKEN` (404 today). The email links to `/reset-password?token=…` |
| `POST /auth/reauth` `{password, purpose: "account_delete"}` | `{reauth_token, expires_in}` (404 today) |
| `DELETE /users/me` with `X-Reauth-Token` | 202 `{erasure_request_id}`, and everything is really erased |
| `POST /auth/refresh` | Extends the session, and takes the same token again for 30 seconds |
| Any 429 | With CORS headers and `Retry-After` |

Orchestrator:

| Call | Answer |
|---|---|
| `POST /api/v1/orchestrator/chat` | `crisis {level, categories, resources: [{name, contact, kind}]}` with each message; 403 `CONSENT_REQUIRED`, also then with `crisis`; 404 `THREAD_NOT_FOUND`. Conversations from before stay readable |

## Crisis words

The app decides on the device, with the rules of `src/solace_clinical/crisis_lexicon_v1.yaml`
(version 1.0.0). After a change there, run `python scripts/crisis-rules.py <backend folder>`
here: it takes over the rules, and the sentences both sides are tested with. The rules
are still provisional until a clinician has signed them off.

- "I feel like ending it all" was answered with `risk_level: NONE`, although these rules
  find it: the orchestrator does not use them yet.
- Missing in them, and added on our side in `src/shared/safety/moreRules.ts`: "I'm giving up
  on life", "I have nothing to live for", "I'm done with life", "I should just die", "want 2
  die", "I can't take this anymore", "I can't keep myself safe", "blow my brains out", "I wish I
  wouldn't wake up", "I drank bleach", "I'm not safe", worry about someone else ("my son wants
  to kill himself") and more. Each has a test in `crisisSentences.test.ts` or beside it.
- Found in them by accident: "dying of embarrassment", "I need to die my hair", "living room". The
  app takes these out before it looks. "My boss is going to kill me" opens help on purpose: the
  same words can be about violence at home.

Suggested, and in no plan yet: a list of someone's conversations
(`GET /api/v1/orchestrator/sessions`), without which they show only on the device
they were held on, and erasing one of them
(`DELETE /api/v1/orchestrator/sessions/{id}?thread_id=`).
