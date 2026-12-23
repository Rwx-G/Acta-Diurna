# Technical Backlog - Acta Diurna

Open items only. Once a finding is fixed or a decision is taken it is dropped from here; the code, the CHANGELOG, and git history are the record. Nothing below blocks the current scope.

## Deferred (waiting on a trigger)

- **SvelteKit 3 migration.** Four advisories on SvelteKit are only fixed in 3.x. They concern remote functions, `query.batch`, prerendered pages and external redirects from enhanced forms, none of which the app uses. The move touches every `$lib` import (about 310 files), `$app/environment`, the tsconfig base and adapter-node 6. Trigger: adopting any of those features, or the end of 2.x support.
- **Svelte deprecation warnings.** `svelte-check` reports 53 warnings since Svelte 5.63 (`class:` directives, `{@const}`, `use:` actions). They still work; clear them before Svelte 6.
- **Prettier 3.10 / prettier-plugin-svelte 4.2.** Held back because they reformat 18 files, including the whitespace-sensitive inline renderer. Take them in a formatting-only commit with a render comparison.
