# Backup and restore

An instance keeps its data in two places, and a backup needs both:

- the **PostgreSQL database**: reports, published versions, skeletons, shares, tokens
  and the access history;
- the **`uploads` volume**: the uploaded data files and the images. Without it, restored
  reports lose their images and their data sets can no longer be refilled.

Keep a copy of `.env` as well, in a safe place: it holds the secrets. With a different
`SESSION_SECRET`, everyone has to sign in again, and existing share links keep working
but can no longer be copied from the workspace.

The commands below run from the folder that holds `docker-compose.yml`. On Windows, use
a Bash shell such as WSL: PowerShell can corrupt a binary stream.

## Back up

```bash
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > acta-db.dump
docker compose exec -T app tar -C /data/uploads -czf - . > acta-uploads.tar.gz
```

Take the database first: a file uploaded in between is then an extra file, never a
missing one. Both commands run while the instance is in use. The dump contains reader
email addresses, so store it as carefully as the instance itself.

## Restore

On a new host, install the same version of the app and put `.env` back first, then
start the database alone with `docker compose up -d --wait db`.

```bash
docker compose stop app
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction' < acta-db.dump
docker compose run --rm --no-deps -T --entrypoint tar app -C /data/uploads -xzf - < acta-uploads.tar.gz
docker compose up -d
```

This replaces the content of the database. The restore is a single transaction: if it
fails, the database is unchanged. A backup from an older version is brought up to date
by the [migrations](migrations.md) at the next start; do not restore a newer backup into
an older version.

## Before an upgrade

Take a backup first. A failed migration rolls back on its own, but going back to an older
version after a successful one needs the backup.
