# Finken API

The API keeps every user's records in PostgreSQL and checks every save with the same money rules the app uses (`packages/domain`). The web app reaches it through `ApiStorage` and `ApiAuthService` (`apps/web/src/data/api.ts`), which implement the same interfaces as browser storage, so the screens and money logic are unchanged.

## Sign-in

**Finken's own sign-in** (`AUTH_MODE=password`, the default for real servers; [SIGN-IN.md](SIGN-IN.md)):

| Method and path | What it does |
| --- | --- |
| `POST /v1/auth/register` | `{"email", "password", "name"?, "timeZone"?}`: a new account, signed in. Answers `{accessToken, expiresAt}` and sets the session cookie. `409` if the email has an account; `400` with `field` for a weak password or a bad email. |
| `POST /v1/auth/login` | `{"email", "password"}`: the same answer as register. A wrong email or password gets `401` with one message; after 5 in a row, `429` for 15 minutes. |
| `POST /v1/auth/refresh` | With the session cookie and `X-Finken-Session: 1`: a new access token, and a new cookie. |
| `POST /v1/auth/logout` | With the cookie and the header: ends this device's session. |
| `POST /v1/auth/forgot` | `{"email"}`: always `202`. Real accounts are emailed a link to set a new password. |
| `POST /v1/auth/reset` | `{"token", "password"}`: sets the password from the emailed link, signs out every device and signs this one in. |
| `POST /v1/auth/verify` | `{"token"}`: confirms the email from the emailed link. |
| `POST /v1/auth/password` | Signed in, `{"current", "password"}`: a new password; every other device is signed out. |
| `POST /v1/auth/logout-others` | Signed in: ends every other session. Answers `{ended}`. |
| `POST /v1/auth/verify/resend` | Signed in: sends the confirmation link again. |
| `GET /v1/dev/mail?to=` | Development servers only: the emails that would have been sent. |

Every request under `/v1` needs `Authorization: Bearer <token>`. Without a valid token the answer is `401 {"error": "Sign in again."}`. Too many requests get `429` with `Retry-After` ([SECURITY.md](SECURITY.md)). Every answer has an `X-Request-Id`; a server failure answers `500 {"error": "Something went wrong. Try again.", "requestId"}`, and the details are in the log under that id.

- **`AUTH_MODE=oidc`** (staging and production): tokens come from the sign-in provider. The API checks the signature against the provider's published keys (`AUTH_JWKS_URL`), and the issuer, audience and expiry (`AUTH_ISSUER`, `AUTH_AUDIENCE`). Any OpenID Connect provider works this way (Auth0, Okta, Microsoft Entra ID, AWS Cognito, Keycloak, Zitadel), so connecting one is a settings change. The token is the provider's ID token, made out to the web app's client id ([SIGN-IN.md](SIGN-IN.md)).
- **`AUTH_MODE=dev`** (development and tests only): the API signs its own tokens with `AUTH_DEV_SECRET`, and `POST /v1/dev/token {"subject", "email"?, "name"?}` returns one. The API refuses to start in this mode when `NODE_ENV` is `staging` or `production`.

A user record is created the first time a new provider identity calls the API. The provider's subject is the link; Finken's own user id is separate.

## Endpoints

| Method and path | What it does |
| --- | --- |
| `GET /health` | The process is running. No sign-in. |
| `GET /ready` | The database can be reached (`503` if not). No sign-in. |
| `GET /v1/me` | The signed-in user: `id`, `email`, `name`, `timeZone`, `access` (`member`, or `invite-needed` in a closed beta) and `usage` (`yes`, `no`, or `null` until asked). |
| `PATCH /v1/me` | Change `name`, `timeZone` (an IANA name such as `Asia/Karachi`) or `usage` (`true`/`false`; `false` deletes what was counted). |
| `POST /v1/beta/join` | `{"code"}`: joins the closed beta with an invite code. Wrong, used-up, revoked and expired codes all get the same answer; 10 tries an hour ([BETA.md](BETA.md)). |
| `POST /v1/feedback` | `{"kind": "problem" \| "idea" \| "praise", "message", "screen"?, "release"?}`: feedback in the person's words (10 an hour). |
| `POST /v1/usage` | `{"events": [{"name", "n"}]}`: usage counts. Kept only for people who said yes, and only names from `@finken/domain/usage`; anything else is dropped. |
| `GET /v1/records/:collection` | Every live record of one kind in the user's Spaces. |
| `POST /v1/records/:collection/get` | `{"ids": [...]}`: those records, deleted ones included, from the user's Spaces only. |
| `POST /v1/batch` | Saves and deletes, all or nothing. See below. |
| `GET /v1/export` | Everything the person has: profile, memberships and every record of their Spaces, deleted ones marked. A JSON file (at most 10 an hour). |
| `DELETE /v1/me` | `{"confirm": "DELETE"}`: deletes the account and every Space it owns, for good ([PRIVACY.md](PRIVACY.md)). |
| `POST /v1/client-errors` | `{"message", "where"?}`: an error the web app ran into. Only the message and the page. |
| `GET /metrics` | Monitoring numbers, with `METRICS_TOKEN` ([OPERATIONS.md](OPERATIONS.md)). |
| `GET /v1/push/key` | The public key a device needs to ask for reminders. `404` when the server sends none (no VAPID keys). |
| `POST /v1/push/subscriptions` | `{"endpoint", "keys": {"p256dh", "auth"}}` from the browser's push subscription. Only the real push services are accepted (Google, Mozilla, Microsoft, Apple). |
| `DELETE /v1/push/subscriptions` | `{"endpoint"}`: this device no longer wants reminders. |
| `GET /v1/spaces/:id/members` | Who is in the Space and their role. Any member may ask; only the owner sees other people's emails. |
| `PATCH /v1/spaces/:id/members/:userId` | `{"role": "editor" \| "viewer"}`: the owner changes what someone may do. |
| `DELETE /v1/spaces/:id/members/:userId` | The owner removes someone, or a member leaves (their own id). The owner cannot leave. |
| `POST /v1/spaces/:id/invites` | `{"role"}`: the owner makes a one-person invite. Returns the code (`SPC-XXXX-XXXX`) once; it works for 7 days. |
| `GET /v1/spaces/:id/invites`, `DELETE /v1/spaces/:id/invites/:inviteId` | The owner's invites still waiting, and cancelling one. |
| `POST /v1/spaces/join` | `{"code"}`: joins the Space. Wrong, used, cancelled and expired codes all get the same answer; 10 tries an hour. |
| `GET /v1/changes?since=N` | Everything changed in the user's Spaces after change number `N`, deletes included, with the next `cursor`. For sync. |

**In a closed beta** (`BETA_ACCESS=invite`): someone who has not entered an invite code gets `403` with `"code": "invite_needed"` from everything except their profile, export, account deletion, joining, feedback, error reports and removing a reminder device.

Collections: `spaces`, `accounts`, `categories`, `people`, `obligations`, `recurring`, `transactions`, `budgets`, `goals`, `goalEntries`. Records have the shapes in `packages/domain/src/types.ts`, with money in whole paisa. Each also carries `createdAt`, `createdBy`, `updatedAt`, `updatedBy`, `version` and, once deleted, `deletedAt` and `deletedBy`.

## Saving: `POST /v1/batch`

```json
{
  "puts": { "transactions": [{ "id": "…", "spaceId": "…", "type": "expense", "amount": 125050, "…": "…" }] },
  "deletes": { "budgets": ["…"] }
}
```

The app sends everything it saves in the same moment as one batch. The server:

1. **Checks each record's shape**: known kinds and statuses, text lengths, real dates, money as whole paisa. Failure: `400`.
2. **Checks permission.** The user must be an owner or editor of every Space the batch touches. Only the owner can delete a Space. A record's id can never be reused to overwrite a record in another Space, and records cannot move between Spaces. Failure: `403`, with the same message whether the record is someone else's or does not exist, so nothing leaks.
3. **Writes**, in one database transaction. Ids are chosen by the app, so a retried batch finds its records already there. Saving a record exactly as stored changes nothing, not even its version. The same record twice in one batch: the last copy wins. Deleting marks records deleted, and deleting one that is already deleted does nothing.
4. **Runs the money rules** on the Spaces as they will be after the batch:
   - each saved transaction passes `checkTransaction` (accounts and categories from its Space, refunds within what is left, payments within what is owed, and so on);
   - transactions and money owed are in their Space's currency;
   - money owed never drops below what has been paid or handed over, and shares never add up to more than the expense;
   - no goal has more taken out than was put in;
   - the two halves of a move between Spaces (`move_out` and `move_in`) point at each other and agree on amount, date and currency, and are saved and deleted together (one batch). Both Spaces must be ones the user can change, unless the other Space has been deleted; deleting a whole Space leaves the other halves standing;
   - nothing still in use points at a record being deleted.
   Failure: `422`, with the message the app would show, plus `collection` and `id`.
5. **Commits.** The database then checks its own rules (below). If any of them fails, nothing in the batch is saved.

The creator of a new Space becomes its owner.

A batch may carry `editedAt`, the moment the changes were made on the device. See the next section.

The answer is `{ "written", "deleted", "superseded" }`. `superseded` lists records the batch did not change because a later edit was already stored.

## Sync, offline use and conflicts

The web app's `SyncedStorage` (`apps/web/src/data/sync.ts`) keeps a copy of the account's records on the device:

- **Reads** come from that copy, so the app opens instantly and works offline.
- **Writes** change the copy at once. They also go into an **outbox** saved on the device, one entry per action, so nothing is lost if the app closes while offline.
- **Syncing** sends the outbox in order, then asks `GET /v1/changes?since=N` for only what changed since the last sync, deletes included.
  - It runs straight after each change, every 30 seconds, and when the connection or the tab comes back.
  - A change still waiting in the outbox is never overwritten by an older one arriving from the server.
  - A failed connection is never treated as a refusal: the outbox simply waits.

**Conflicts: the later edit wins.**
- Every record keeps `editedAt`, the time of its last edit on the device that made it.
- When two devices change the same record, the server keeps the later edit, whichever reaches it first. The other device takes the winning version on its next sync. This applies to deletes too: a delete made before a later edit is ignored.
- The server never accepts an edit time in the future, so a device with a wrong clock cannot win for good.

**Every change still has to pass the money rules.** Say two devices each refund the rest of the same expense while offline. The server accepts the first refund and refuses the second. The refused device then:
- undoes the change on its copy and puts back the server's version;
- shows the reason: "A change made earlier could not be saved: That expense has already been refunded in full."

Balances are always worked out from the stored transactions, so they can never be left half-updated.

**The change feed never skips a change.** Batches are written one at a time, so change numbers are handed out in the order batches commit. This uses one database lock, which is simple and plenty for launch; locking per Space would scale further.

## Moving data saved in a browser into an account

Before accounts lived on the server, Finken saved everything in the browser: a guest's Spaces, and the Spaces of accounts made on that device. `LocalDataMover` (`apps/web/src/data/migration.ts`) moves chosen Spaces into the signed-in account. Right after signing in, the app offers it if the browser has any (Settings has it too).

- **One Space at a time, all or nothing.** Each Space and everything in it goes up as one `POST /v1/batch`, so the server checks the whole Space with the usual money rules and keeps all of it or none. A Space with more than 5,000 records of one kind is not moved automatically; the person is asked to contact support.
- **Checked once it arrives.** Every record is read back and compared with the browser's copy, field by field, and the Space's total balance is worked out from both. Only a Space that matches is marked as moved (`moved:<spaceId>` in the browser's settings), and the screen says what was moved and what its balance is.
- **Safe to repeat.** Ids stay the same, so a retry never makes a second copy, and a Space already moved is skipped. The batch carries the time of the Space's latest edit in the browser as `editedAt`, so if the account changed a record after an earlier attempt (say the answer was lost on the way), the account's newer version is kept.
- **Whose data it is.** A guest's Spaces can be moved by whoever is signed in on that browser, as the guest could always open them. Spaces of an account made on the device need that account's password first. A Space already moved to one account cannot be moved into another: the browser's mark says so, and the server refuses, since the ids belong to a Space in another account.
- **When the server refuses.** Nothing in that Space is moved, and the message names the record ("Lunch on 2025-01-02: 900 of this has already been refunded…"), so the person can fix it in the browser and try again. A record saved in a form the account cannot take is named too, with a suggestion to contact support.
- **Nothing is deleted** from the browser unless the person asks ("Remove moved Spaces from this browser"), and only Spaces marked as moved can be removed. They can also save a backup file of everything first.

In account mode, the account's own offline copy lives in a separate browser database (`finken-account`), which is cleared on logging out. Logging out warns first if changes have not been sent yet. The last known profile is kept with it, so Finken opens without a connection or when the server is down.

## What the database enforces on its own

`apps/api/migrations/0002_money_records.sql`:

- money columns are whole numbers within JavaScript's exact range, and positive where the model says so;
- kinds, types and statuses are one of the known values;
- a transfer has a destination and only a transfer does, and a refund points at the expense it refunds;
- every link (account, category, person, loan, refund, recurring item, goal) points at a record in the **same Space**. This uses composite foreign keys on `(space_id, id)`, checked at commit, so a batch can save records that point at each other in any order.

## Sharing a Space

A Space can be shared: a business with staff and an accountant, or a family. Each member has one role:

| Role | Can |
| --- | --- |
| Owner | Everything: records, the Space itself, deleting it, and who is in it. One per Space, and it never changes. |
| Editor ("can edit") | Add and change every kind of record, and rename the Space. Not delete it, and not manage people. |
| Viewer ("can view") | See every record and report. Nothing else: every save is refused (`403`). |

**Inviting.** The owner calls `POST /v1/spaces/:spaceId/invites` with `{ role }`. The answer holds a single-use `SPC-` code that lasts 7 days.
- **By email:** add `email` to the request and Finken emails that person the code, with a link (`APP_URL/more/spaces?join=CODE`) that fills it in.
- The answer then also says `emailed: true` or `false`. If the email couldn't be sent, the code is still made, so the owner can pass it on themselves.
- The address is not stored.
- An owner can send up to 20 invitation emails an hour.

**Joining** gives every record in the Space a new change number, so the new member's devices receive the Space's whole history through the ordinary change feed, however far they had already synced. Every page of `GET /v1/changes` also carries `memberships` (each Space and the person's role). Devices use it to show who may do what, and to remove a Space someone has left or been removed from, along with its records.

## Permissions

`space_members` links users to Spaces with a role: `owner`, `editor` or `viewer`. Viewers can read but not write. Every read and write is filtered through this table. Sharing a Space with someone (adding members) has no endpoint yet; the table is ready for it.

## Not done yet

- Choosing the sign-in provider. The web app's sign-in through it is built and tested against a stand-in ([SIGN-IN.md](SIGN-IN.md)).
- Turning account mode on for real users: it needs the provider's sign-in. Until then account mode (`VITE_API_URL`) signs in with a development-only sign-in that a staging or production API refuses.
- Sync state is shown in Settings only; there is no indicator elsewhere on screen yet.
- Rate-limit counts are kept per API process; move them to a shared store before running several instances ([SECURITY.md](SECURITY.md)).
- Reading a large Space in pages, and checking a batch without loading the whole Space: before Spaces get very large.
