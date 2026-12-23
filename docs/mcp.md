# MCP server

An agent that speaks the Model Context Protocol can write and publish reports on your
instance. The server is part of the application, at `/api/mcp`, over Streamable HTTP. There
is nothing else to run.

## Connect

Create a token in **Settings**, then give the client the address and the token. With Claude
Code:

```bash
claude mcp add --transport http acta-diurna https://reports.example.com/api/mcp \
  --header "Authorization: Bearer <TOKEN>"
```

Other clients take the same two values, often as:

```json
{
	"mcpServers": {
		"acta-diurna": {
			"type": "http",
			"url": "https://reports.example.com/api/mcp",
			"headers": { "Authorization": "Bearer <TOKEN>" }
		}
	}
}
```

## What an agent can do

The client lists the tools and their parameters. They cover the document schema, reports
from creation to deletion, skeletons, data, images and outline-first generation. Sharing is
not among them: only an author creates a link, in the workspace.

Ask for the outcome, for example: "Start the next issue of the weekly operations report,
fill it with this CSV, tell me which blocks did not match, and leave it as a draft."

An agent that writes the content itself needs no model on the instance. The generation tools
are for the case where the instance calls its own
[configured model](configuration.md#ai-generation).

## Before connecting one

- The token lets the agent publish and delete its author's reports. Use one token per agent,
  so that it can be revoked alone, and keep your client's confirmation on for the tools that
  publish or delete.
- What an agent writes is validated like any other report and shown as text: it cannot add
  HTML or scripts to a page.
- Content an agent reads, a data file for example, may contain instructions meant for it.
  Review a draft before publishing it.
