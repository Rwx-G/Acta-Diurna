# Configuration

Everything is set through environment variables, read once at boot. With Docker
Compose they live in `.env`, next to `docker-compose.yml`. The annotated list of
every variable is [`.env.example`](../.env.example), and a wrong value stops the
boot with a message naming the variable.

A minimal instance needs three values: `POSTGRES_PASSWORD`, `SESSION_SECRET` and
`AUTHOR_PASSWORD_HASH`. Set `ORIGIN` to the public URL as soon as the instance is
reached by anything else than `localhost`. [Installation](installation.md) shows how
to generate them. Settings that only matter behind a proxy are in
[Deployment](ops/deployment.md).

Apply a change with `docker compose up -d`: `restart` keeps the old values.

- **Another port**: set `PORT`, and `ORIGIN` with the same port
  (`ORIGIN=http://localhost:8080`), or forms are refused.
- **Another password**: generate a new `AUTHOR_PASSWORD_HASH` with the command from
  [Installation](installation.md).
- **Is it working?** `GET /healthz` answers 200, or 503 when the database does not answer.

## Authentication modes (single vs multi-author)

The instance runs in one of two authentication modes. The mode is chosen
**entirely by the SMTP environment at boot** - there is no runtime toggle, no
web-UI "verify" button, and no persisted "verified" flag. SMTP present means
multi-author mode; SMTP absent means single-author mode.

| | Single mode (SMTP absent) | Multi mode (SMTP configured) |
|---|---|---|
| Author sign-in | One shared password (`AUTHOR_PASSWORD_HASH`) | Email magic link, self-service within `AUTHOR_EMAIL_DOMAIN` |
| Password login | Enabled | **Disabled** (the field is absent, the action refuses) |
| Author identity | Anonymous (one implicit author owns everything) | The signed-in email (shown in the workspace) |
| Reports | One implicit owner | Each author sees only their own (tenancy filtering) |
| Reader shares | Unverified consultation tokens | Verified magic-link reader flow (optionally domain-restricted) |

The login screen reflects the mode automatically: single mode shows the password
field, multi mode shows the email field - never both. In multi mode the workspace
surfaces the logged-in author's email near the sign-out button, and each author
sees only their own reports, data sets, shares, and tokens.

### Identity env vars

These select and shape multi-author mode. All are read once at boot.

| Variable | Required | Description |
|----------|----------|-------------|
| `SMTP_HOST` | for multi | Presence of the SMTP block is what selects multi mode |
| `SMTP_PORT` | with SMTP | Relay port (e.g. `25`, `465`, `587`) |
| `SMTP_FROM` | with SMTP | Envelope-from address for sign-in mail |
| `SMTP_FROM_NAME` | optional | Friendly sender display name (e.g. `Acta Diurna`); rendered as `Name <address>` so recipients see a name, not the bare address. Unset means the address alone. Line breaks are rejected |
| `SMTP_USER` / `SMTP_PASSWORD` | optional | Relay credentials; omit both for an unauthenticated relay |
| `SMTP_TLS_MODE` | optional | `starttls` (the default), `tls`, or `none` (plaintext, internal relay only) |
| `AUTHOR_EMAIL_DOMAIN` | for multi | Bare domain (e.g. `example.com`); author self-sign-up is restricted to emails within it |
| `INITIAL_OWNER_EMAIL` | for multi | The author who inherits the password-era reports on the first multi boot; must be within `AUTHOR_EMAIL_DOMAIN` |
| `READER_EMAIL_DOMAINS` | optional | Comma-separated reader destination allow-list (e.g. `*.example.com, example.org`); unset means any verified reader may read, subject to the per-share recipient list |

The SMTP block is **all-or-nothing**: once the host, port, sender address or
credentials are set, `SMTP_HOST`, `SMTP_PORT` and `SMTP_FROM` must all be present,
otherwise the container refuses to boot. `SMTP_TLS_MODE` and `SMTP_FROM_NAME` alone
configure nothing. A partial relay config is caught at startup, not at send time.

### Fail-fast boot rules (no lockout by misconfig)

When SMTP is configured (multi mode), env validation **additionally requires**
`AUTHOR_EMAIL_DOMAIN` and `INITIAL_OWNER_EMAIL`, and `INITIAL_OWNER_EMAIL` must
sit **inside** `AUTHOR_EMAIL_DOMAIN` (case-insensitive). A missing or out-of-domain
value fails the boot with an actionable message rather than starting an instance
where nobody can authenticate - multi mode has no password fallback, so a silent
lockout by misconfiguration must be impossible. In single mode none of these are
required.

### Bare internal relay (port 25, no TLS, no auth)

An internal smarthost on port 25 with no credentials is supported. Set
`SMTP_TLS_MODE=none` and omit `SMTP_USER` / `SMTP_PASSWORD`: the mailer builds the
transport with `secure:false`, no `requireTLS`, and no `auth` object, and
`transporter.verify()` succeeds on that profile. Authenticated STARTTLS (587) and
implicit-TLS (465) profiles work unchanged - set `SMTP_TLS_MODE` and the
credentials accordingly. Plaintext (`none`) is for trusted internal relays only.

### Validate SMTP before relying on it

A command connects to the relay with the configured settings. It reports success, the
SMTP code the relay answered, or that the relay is unreachable, and never prints a
credential. It does not change the operating mode:

```bash
docker compose exec app node scripts/smtp-test.ts
# from a source checkout:
pnpm smtp:test
```

Then **Send test email** in **Settings** checks that a message really arrives.

### Legacy-report inheritance (first multi boot)

The first time an instance boots in multi mode, every pre-existing
(password-era) report is assigned to the author identified by
`INITIAL_OWNER_EMAIL`. This is deterministic, one-time, and idempotent: no report
is orphaned and there is no "claim" race. This is why `INITIAL_OWNER_EMAIL` is
required and must be in-domain - it is the account that ends up owning the
existing reports.

### Lockout and recovery

Multi mode has **no password and no break-glass**. If SMTP breaks (the relay is
unreachable, credentials rotate, the domain config drifts), authors cannot sign
in until you fix it. There are two recovery paths, both through the **same env
surface that set the mode**:

1. **Fix the SMTP settings** in `.env`, run `docker compose up -d`, then the SMTP
   test above.
2. **Remove the SMTP settings** from `.env` and run `docker compose up -d`. The instance drops to
   single mode and the password login (`AUTHOR_PASSWORD_HASH`) works again -
   immediate regained access.

The downgrade (multi -> single, SMTP removed) is an assumed, documented
transition: multi-era reports collapse under the single password author (the one
implicit owner). Re-adding the SMTP block returns to multi mode; ownership is not
re-keyed, because the implicit author is pinned to `INITIAL_OWNER_EMAIL` when it
is set. Existing consultation-token or magic-link shares are handled safely across
the transition (no stale share ever escalates access).

## AI generation

Off by default. The app calls a model only when both conditions hold:

1. `LLM_BASE_URL` and `LLM_MODEL` name an OpenAI-compatible endpoint: a cloud API, a
   local Ollama or llama.cpp server, or a compatible proxy. `LLM_API_KEY` is optional.
2. `AI_GENERATION_ENABLED=true`.

There is no default endpoint. An unreachable endpoint does not stop the boot; the
error is shown when a generation is requested. **Test connection** in **Settings** checks
the endpoint. Generating sends it:

- the author's intent, and the outline they approved;
- the section titles and block types of the skeleton, when one is chosen;
- the field names and up to 20 rows of the data set, when one is attached.

## Reader session lifetime

`READER_SESSION_TTL` (days, OPTIONAL, no default) bounds how long a verified
reader's session cookie stays valid on its own.

**Unset (the default) means reader sessions do not expire by themselves.** This is
deliberate: access is governed by the **share**, not the session - the
reader gate re-checks the share's liveness (its optional expiry and its revocation
state) on **every load**, so expiring or revoking a share cuts access promptly
regardless of how old the reader session is. A reader session is therefore only as
durable as the share it was minted for.

The trade-off to weigh: with no session TTL, a **leaked reader cookie stays valid
for as long as the share lives**. The per-load share-liveness re-check is the
primary mitigation (revoke or expire the share and the stolen cookie is dead on
the next request), but it only helps if you actually revoke. For **sensitive
reports**, set `READER_SESSION_TTL` to a small number of days so a leaked cookie
also ages out on its own, bounding its lifetime even when you never revoke the
share. Example: `READER_SESSION_TTL=7`. The author session is a fixed 7 days and
is unaffected by this variable.

## Purge job knobs

A boot-registered sweep deletes spent verification tokens, orphaned data sets,
images no document references any more, and (when configured) aged reader access-audit records.

- `PURGE_INTERVAL_MINUTES` (default 60): how often the sweep runs.
- `DATA_SET_ORPHAN_RETENTION_DAYS` (default 30): grace window before an unbound
  data set (and its uploaded file) is treated as an orphan and deleted. An
  unbound data set is a legitimate transient state, so this window separates a
  fresh upload from an abandoned one. The same window applies to images that no
  draft, published version or skeleton references.
- `ACCESS_RECORD_RETENTION_DAYS` (no default, OPTIONAL): retention window in days
  for the reader access-audit trail (the **Access audit** workspace view - who
  opened which of an author's reports, when). **Unset means the audit history is
  kept indefinitely** - the conservative default, so audit history is never
  destroyed by accident. Set a number of days and the sweep deletes access
  records whose access timestamp is older than that window. This is the GDPR data
  minimization knob: bound how long reader-access history lives. The audit view
  is owner-scoped (each author sees only accesses to their own reports), so
  retention applies uniformly across authors.

The sweep never runs under `NODE_ENV=test`.

## Database connection pool

`DB_POOL_MAX` (default 10, bounded 1-100) sizes the pg connection pool. The
default suits a single author plus light reader traffic. Raise it when the reader
realm carries concurrent load and the database is provisioned for the
extra connections; keep it below the Postgres `max_connections` ceiling minus
headroom for migrations and maintenance.
