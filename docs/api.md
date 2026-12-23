# REST API

Scripts can manage reports, start one from a skeleton, and send data and images over HTTP,
under `/api/v1`. Sharing is only available in the workspace. The instance describes its own
endpoints:

- `/api/v1/openapi.json` - the OpenAPI specification;
- `/api/v1/schema` - the JSON Schema of a report document, with examples.

Both are public. Every other endpoint needs a token.

## Tokens

Create a token in **Settings**. It is shown once. Send it with each request:

```
Authorization: Bearer <TOKEN>
```

A token acts as the author who created it and does not expire. Revoke it in **Settings**
when it is no longer used.

## A recurring report from a script

Start the next issue, push the new data, publish:

```bash
BASE=https://reports.example.com/api/v1
AUTH="Authorization: Bearer $ACTA_TOKEN"

NEXT=$(curl -sf -X POST -H "$AUTH" "$BASE/reports/$PREVIOUS_ID/duplicate" | jq -r .id)

curl -sf -X POST -H "$AUTH" -H 'Content-Type: text/csv' \
  --data-binary @week.csv "$BASE/data-sets?reportId=$NEXT"

curl -sf -X POST -H "$AUTH" "$BASE/reports/$NEXT/publish"
```

The answer to the data push has a `summary` and one diagnostic per block, saying whether it
was filled. Check it before publishing: a field that no longer matches is reported there,
not as an error.

## Conventions

- **Errors** are `application/problem+json` (RFC 9457). An invalid document answers 422 and
  names the block and the field, with a hint.
- **Concurrent edits.** Send the `updatedAt` you last read as `expectedUpdatedAt`, and the
  write is refused with a 409 if the report changed since. Without it, the last write wins.
- **Published reports are read-only.** Writing to one answers 409: unpublish it first, or
  duplicate it.
- **Lists of reports** come most recently updated first, in pages: pass `nextCursor` back as
  `?cursor=`.
- **Another author's resource** answers 404, like one that does not exist.
- **Failed authentication** is rate limited, with a 429 and `Retry-After`.
