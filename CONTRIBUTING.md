# Contributing to Acta Diurna

## Set up

You need Node 22, pnpm and Docker.

```bash
pnpm install
cp .env.example .env          # then uncomment DATABASE_URL and fill the secrets
pnpm auth:hash                # prints the value of AUTHOR_PASSWORD_HASH
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
pnpm dev                      # http://localhost:5173
```

`docker-compose.dev.yml` also has a mail double, to work on the multi-author mode: its header
explains how to use it.

## Check a change

```bash
pnpm check                    # types; warnings count as errors
pnpm lint
pnpm test:setup               # once: the browser the tests use

pnpm build                    # the commands below use its output
pnpm test                     # unit and component tests
pnpm test:e2e                 # needs Docker
pnpm test:e2e:multi           # the multi-author mode, needs Docker
pnpm reader:budget            # size of the JavaScript sent to readers
node scripts/image-test.ts <image>   # installs a built image and uses it
```

Build again before each end-to-end run, otherwise it tests the previous code. CI runs all of
this: [`ci.yml`](.github/workflows/ci.yml).

After a change to the document schema, run `pnpm schema:export` and commit the result. New
fields are optional, so that existing reports stay valid.

[Architecture](docs/architecture.md) explains where things go and which boundaries to respect.

## Submit it

- Branch from `main` as `feat/<name>` or `fix/<name>`.
- One logical change per commit, with its tests, following
  [Conventional Commits](https://www.conventionalcommits.org):
  `fix(share): refuse a malformed address`.
- Describe a change that users can see under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md),
  and update the page under `docs/` that covers it.
- Ask before adding a dependency.

Report a vulnerability privately: see [SECURITY.md](SECURITY.md).

By contributing you agree that your work is licensed under Apache-2.0.
