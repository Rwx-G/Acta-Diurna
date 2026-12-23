# Architecture

SvelteKit on Node with `adapter-node`, PostgreSQL through Drizzle, TypeScript throughout.
One process serves everything.

## One service layer, four ways in

| Surface                  | Who                   | Credential                                                |
| ------------------------ | --------------------- | --------------------------------------------------------- |
| Workspace                | Authors, in a browser | Author session cookie                                     |
| REST API, `/api/v1`      | Scripts               | Personal access token                                     |
| MCP server, `/api/mcp`   | Agents                | Personal access token                                     |
| Reader, `/r/` share link | Readers               | The link, and a reader session cookie when readers verify |

These surfaces only translate requests: the rules live in the services under
`src/lib/server`. A credential for one kind of user never works for another.

## Modules

| Path                              | Role                                                      |
| --------------------------------- | --------------------------------------------------------- |
| `src/lib/schema`                  | Document model, versions, JSON Schema export, diff engine |
| `src/lib/render`                  | The report renderer: slides, charts, blocks, themes       |
| `src/lib/ui`, `src/routes`        | Design system, workspace, API and reader routes           |
| `src/lib/server/documents`        | Reports: create, save, publish, duplicate                 |
| `src/lib/server/skeletons`        | Skeletons                                                 |
| `src/lib/server/ingestion`        | CSV and JSON parsing, field mapping, refill               |
| `src/lib/server/assets`           | Images                                                    |
| `src/lib/server/sharing`, `audit` | Share links, recipients, access history                   |
| `src/lib/server/auth`, `authors`  | Sessions, tokens, rate limits, author scope               |
| `src/lib/server/mail`             | Email delivery                                            |
| `src/lib/server/mcp`, `ai`        | MCP tools, model connector and outline-first generation   |
| `src/lib/server/db`               | Database schema, connection, migrations at boot           |
| `src/lib/server/maintenance`      | Periodic cleanup                                          |

## The life of a report

1. **Write.** Whatever the surface, the document is validated against the schema before it is
   stored. An invalid document is never stored.
2. **Publish.** The server freezes a copy. What a reader needs beyond the document, such as
   the change since the previous issue, is computed here and stored in the copy.
3. **Read.** The renderer turns the copy into HTML on the server.

## Boundaries

- `src/lib/render` is pure: a document in, markup out. It imports no server code, fetches
  nothing and never outputs raw HTML. ESLint enforces the import rule.
- `src/lib/schema` imports neither server nor interface code. `static/schema/v1.json` is
  generated from it.
- The document format only grows: a new field is optional, and older documents stay valid.
- Every read or write of an author's data carries the author's scope.

## Known limits

- One process is assumed: rate limits are kept in memory. See
  [Deployment](ops/deployment.md#scaling-and-rate-limiting).
- Uploaded files are on a local volume, not in object storage.

The decisions behind this design, made during planning, are in [prd/](prd/).
