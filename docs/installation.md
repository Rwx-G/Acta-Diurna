# Installation

## Requirements

Docker with the Compose plugin. The database is part of the stack. An SMTP relay and a
model endpoint are optional and can be added later.

## Install

```bash
git clone https://github.com/Rwx-G/Acta-Diurna.git && cd Acta-Diurna
cp .env.example .env
```

Fill three values in `.env`:

| Variable | How to get it |
|----------|---------------|
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | A strong password of letters and digits, for example another `openssl rand -hex 32`. It is placed in a connection URL, where `@`, `/` or `#` would break it |
| `AUTHOR_PASSWORD_HASH` | The hash of the password you will sign in with, from the command below. Keep the single quotes around it: it contains `$` signs |

```bash
docker compose run --rm --no-deps --build --entrypoint node app scripts/hash-password.ts
```

Then start the stack:

```bash
docker compose up -d --build
```

Open `http://localhost:3000` and sign in with the password. The port is published on this
machine only.

If the page does not open, `docker compose logs app` names the setting that is missing or
wrong.

## Next steps

- **Let readers in**: put the instance behind HTTPS with the bundled Caddy profile or
  your own proxy. See [Deployment](ops/deployment.md).
- **Several authors, verified readers**: configure an SMTP relay. See
  [Configuration](configuration.md#authentication-modes-single-vs-multi-author).
- **Schedule backups**: see [Backup and restore](ops/backup.md).
- **Write a first report**: see [Writing reports](authoring.md).

## Upgrade

[Back up](ops/backup.md), read the [changelog](../CHANGELOG.md), then:

```bash
git pull
docker compose up -d --build
```

Database migrations run at start, before the first request. If one fails, the app does not
start and the database is unchanged: see [Migrations](ops/migrations.md).

## Run from source

See [CONTRIBUTING](../CONTRIBUTING.md).
