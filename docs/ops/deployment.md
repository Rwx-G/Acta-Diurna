# Deployment hardening

The default `docker compose up -d` boots a working instance. Before you expose it
to external readers, walk this checklist. Each item is a concrete contract, not a
suggestion; the rate-limiting and cookie guarantees depend on it.

## Reverse proxy contract

The app reads the client IP through adapter-node's `getClientAddress()`. That
helper trusts `X-Forwarded-For` **only when `ADDRESS_HEADER` is set**; otherwise
it returns the socket peer address. Per-IP rate limiting (login, reader
verification, API auth) keys on this address.

Three cases follow:

- **No proxy:** leave `ADDRESS_HEADER` unset. The socket peer is the client.
- **A proxy, and `ADDRESS_HEADER` unset:** the socket peer is the proxy, so every
  client shares one rate-limit bucket. That is safe (it over-limits, never
  under-limits), but one client's failures can slow the others down.
- **`ADDRESS_HEADER=x-forwarded-for` without an XFF-stripping proxy:** an
  attacker sets their own `X-Forwarded-For` header and gets a fresh rate-limit
  bucket on every request. The per-IP brake is then worthless. Only set
  `ADDRESS_HEADER` when the proxy is trusted AND strips any inbound,
  client-supplied `X-Forwarded-For` before adding its own.

Rule: **terminate TLS at the proxy, strip inbound XFF, set the real client IP,
then set `ADDRESS_HEADER=x-forwarded-for`.** If you cannot guarantee the strip,
leave `ADDRESS_HEADER` unset and rely on the global brake.

Second line of defense (always on, no configuration): an IP-independent global
brake sits behind the per-IP limiter on the login, reader-verification, and
API-auth paths, so one flood cannot mint unlimited buckets past the global
ceiling. Reader verification also has a brake per share, so one share's flood
cannot starve verification on other shares.

### Scaling and rate limiting

The rate limiters (login, reader verification, API auth, and their global brakes)
are **in-memory and per-process**. They assume a single app process - the
single-container deploy target. There is no Redis, and the buckets do not
coordinate across processes.

If you run **multiple replicas** of the app behind a load balancer, each replica
keeps its own buckets, so the instance-wide guessing ceiling becomes N x capacity
(N being the replica count): a request that lands on a fresh replica starts with a
full bucket. This is the documented no-Redis trade-off. If you scale
horizontally, front the auth and verification endpoints (`/login`,
`/login/verify`, the reader `/r/*` verification routes, and `/api/*` auth) with a
**shared limiter** - a rate limit at the reverse proxy (which sees all traffic
before it fans out to replicas) or a shared store - because the per-process brakes
cannot enforce a single instance-wide ceiling on their own.

### Bundled Caddy profile (turnkey)

If you do not already run an ingress, the compose file ships an opt-in Caddy proxy
that satisfies this whole contract out of the box - automatic HTTPS plus inbound
XFF stripping. Set the three values in `.env`:

```bash
CADDY_DOMAIN=reports.example.com
ORIGIN=https://reports.example.com
ADDRESS_HEADER=x-forwarded-for
```

then bring the stack up with the profile:

```bash
docker compose --profile proxy up -d --build
```

Caddy provisions a certificate for `CADDY_DOMAIN`, overwrites any client-supplied
`X-Forwarded-For` with the real peer IP (see `Caddyfile`), and proxies to the app
on the internal network. The app port itself is published on `127.0.0.1` only
(`BIND_ADDRESS`); keep it that way with this profile, because a client reaching
the app around the proxy could forge its address. Set `BIND_ADDRESS=0.0.0.0` only
when a proxy on another host forwards to this one, and restrict the port to that
proxy with a firewall. If you already operate nginx, Traefik, or another
ingress, skip the profile and use the manual snippets below instead.

### Trying it locally with TLS and a mail double

`docker-compose.dev.yml` adds Mailpit, which captures every message instead of
sending it. With `CADDY_DOMAIN=localhost`, Caddy issues a certificate from its own
local authority, so the whole multi-author flow can be rehearsed on one machine:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile proxy up -d --build
```

Captured mail is at `http://localhost:8025`. The settings to use are listed at the
top of `docker-compose.dev.yml`. Never run this file on a public host.

### nginx

```nginx
server {
    listen 443 ssl;
    server_name reports.example.com;

    ssl_certificate     /etc/ssl/certs/reports.example.com.pem;
    ssl_certificate_key /etc/ssl/private/reports.example.com.key;

    # Reject oversized bodies at the edge (see body size below).
    client_max_body_size 50m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host              $host;
        # Strip any client-supplied XFF, then set the real peer. Assigning
        # X-Forwarded-For from $remote_addr (not $proxy_add_x_forwarded_for)
        # discards whatever the client sent and writes only the trusted value.
        proxy_set_header X-Forwarded-For   $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

With that proxy in front, set `ADDRESS_HEADER=x-forwarded-for` on the app.

### Caddy

```caddy
reports.example.com {
    request_header -X-Forwarded-For
    reverse_proxy 127.0.0.1:3000
}
```

Caddy terminates TLS automatically and writes a trusted `X-Forwarded-For`; the
`request_header -X-Forwarded-For` directive drops any inbound value first.

## ORIGIN must be https in production

`ORIGIN` is the public URL readers use to reach the instance. Session cookies
(author and reader) take their `Secure` flag from its scheme. An `http://`
`ORIGIN` under `NODE_ENV=production` would ship cookies without `Secure`, sendable
over plaintext.

Env validation **refuses to boot** on an `http://` `ORIGIN` in production
(loopback hosts like `localhost` are exempt - they are browser secure contexts).
Behind a TLS-terminating proxy, `ORIGIN` is still the public `https://` URL (the
proxy speaks plaintext to the app on the internal network, but the cookie scheme
follows the public origin). Contract: `ORIGIN=https://reports.example.com`.

Session cookies additionally carry the `__Host-` name prefix, which the browser
honours only for a `Secure`, `Path=/`, no-`Domain` cookie - so a sibling subdomain
or a downgraded channel cannot plant a cookie that shadows the session. The cookie
is always `Secure`; this is why a non-loopback `http://` origin is refused.

## Body size limit

`BODY_SIZE_LIMIT` is set to `52428800` (50 MB) in `docker-compose.yml`, aligned
with `MAX_UPLOAD_BYTES` so the app's actionable 413 fires instead of a generic
adapter transport error. Raise it only alongside the upload cap.

Add a matching `client_max_body_size 50m;` (nginx) on the proxy so an oversized
body is rejected at the edge before it reaches the app, rather than being
buffered first.

## Database transport security

The default compose stack runs the app and PostgreSQL as sibling containers on a
private Docker network, addressed by service name (`db`). That link is not
loopback but it never leaves the host's private network, so it ships without TLS
and the app does not require it - the trivial-deploy path is unchanged.

A **remote** database (a managed Postgres, a separate host) is different: a
`DATABASE_URL` whose host is non-loopback and that carries **no TLS directive**
ships every query in cleartext over the network between the app and the database.
Under `NODE_ENV=production`, the app logs a single boot `warn` in that case:

> DATABASE_URL points at a remote host with no TLS directive: database traffic is
> unencrypted. For a remote database, set `sslmode=require` in the connection
> string.

Rule: **for a remote database, append `sslmode=require`** (or stronger,
`verify-full`) to `DATABASE_URL`, e.g.
`postgresql://user:pass@db.example.com:5432/acta_diurna?sslmode=require`. A
loopback host and any URL already declaring `sslmode=`/`ssl=true` are exempt.

The default stack logs this warning too, because its database host is `db`. You
can ignore it there: that traffic stays on the private network.

`docker-compose.yml` sets `DATABASE_URL` itself, for the bundled database, so a
value in `.env` has no effect. To use a remote database, set it in a
`docker-compose.override.yml`, which Compose reads on its own.

## Secrets posture

The decided posture for single-host self-hosting passes `POSTGRES_PASSWORD` and
`SESSION_SECRET` via compose `environment:`. Tradeoff: those values are readable
through `docker inspect` and `/proc` on the host. That is accepted because the
operator already owns the docker socket on a single-host deploy; anyone who can
read them can already control the containers.

The app reads its settings from environment variables only; it does not read
`_FILE` variables or mounted secret files. On a host shared by several
administrators, treat access to the Docker socket as access to these values.

## See also

- [Configuration](../configuration.md) - sign-in modes, AI, retention, sessions, pool size.
- [Backup and restore](backup.md) - the database and the uploaded files.
- [Migrations](migrations.md) - what happens at an upgrade, and recovery.
