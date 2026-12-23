/**
 * The Acta Diurna MCP server (story 5.1, FR31) - the FOURTH entry surface over
 * the SAME service layer (reader cookie / author cookie / REST PAT / MCP PAT).
 *
 * Capabilities are exposed as TOOLS (the most agent-portable MCP primitive): an
 * agent that can call tools can drive the whole surface without resource-template
 * support. Each tool delegates to a thin handler in `./tools.ts` that calls the
 * exact documents/skeletons/schema service - no business logic in the wiring.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { version as productVersion } from '../../../../package.json';
import type { AuthorScope } from '#lib/server/authors/index.ts';
import {
	approveOutlineTool,
	createReportTool,
	deleteReportTool,
	duplicateReportTool,
	fillOutlineTool,
	generateOutlineTool,
	getReportTool,
	getSchemaTool,
	getSkeletonTool,
	listReportsTool,
	listSkeletonsTool,
	publishReportTool,
	pushDataSetTool,
	unpublishReportTool,
	updateReportTool,
	uploadImageTool
} from '#lib/server/mcp/tools.ts';

// A permissive document shape: the SERVICE's validateDocument is the real
// validator (FR2 parity), so the tool boundary only asserts "a JSON object" and
// lets an invalid document surface as the 422 with errors[] from the service.
const documentArg = z
	.record(z.string(), z.unknown())
	.describe('A report document (validated by the service; see get_schema).');

// A UUID at the tool boundary (defense in depth), like get_report; a valid-but-
// unknown id still reaches the service and surfaces its 404.
const reportIdArg = z.string().uuid().describe('The report id (UUID).');

// An ISO 8601 timestamp the agent last saw; a stale value yields the service 409,
// a malformed value is rejected here (the REST "a typo fails loudly" rule).
const expectedUpdatedAtArg = z
	.string()
	.datetime()
	.describe('Optimistic-concurrency token: the ISO 8601 updatedAt you last saw.');

export const MCP_SERVER_NAME = 'acta-diurna';
export const MCP_SERVER_VERSION = productVersion;

// A permissive outline shape: the generation service re-bounds the outline when it
// assembles the document and `validateDocument` is the final gate, so the tool
// boundary only asserts "a JSON object" (like `documentArg`) and lets the service
// own the shape. The outline is whatever `generate_outline` returned, posted back
// for the fill.
const outlineArg = z
	.record(z.string(), z.unknown())
	.describe('The outline object, as returned by generate_outline or edited since.');

/**
 * Builds a fresh `McpServer` with the discovery (read) + authoring (write) tool
 * set registered. A new instance per request keeps the stateless-per-request
 * posture (the PAT is the session, no `Mcp-Session-Id` state - NFR13): there is
 * no cross-request server state to share, so construction is cheap and isolation
 * is free.
 */
export function buildMcpServer(scope: AuthorScope): McpServer {
	const server = new McpServer(
		{ name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
		{
			instructions:
				'Authoring surface for an Acta Diurna instance. Fetch the document JSON Schema ' +
				'and examples (get_schema), list skeletons and reports and read a single report ' +
				'to orient, then author with create_report / update_report / publish_report / ' +
				'unpublish_report / delete_report. Push CSV or JSON data onto a draft report and ' +
				'auto-rebind its blocks with push_data_set. Store a picture with upload_image and put the ' +
				'returned id in an image block. For a recurring report, start the next issue with ' +
				'duplicate_report (it keeps the link to the previous issue, so readers can see what ' +
				'changed) or from a skeleton with create_report, then push the new data. To author ' +
				'with AI, call generate_outline to get a proposed outline plus its hash and review it; ' +
				'if you edit it, call approve_outline to get the hash of the edited version. Then call ' +
				'generate_report with the outline and its hash to fill a schema-valid draft (AI ' +
				'generation must be configured and enabled on the instance). The same service layer, ' +
				'validation, and problem-details errors apply as the REST API.'
		}
	);

	server.registerTool(
		'get_schema',
		{
			title: 'Get document schema',
			description:
				'Returns the published document JSON Schema for the current version with minimal ' +
				'and full example documents: { version, schema, examples }.',
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		() => getSchemaTool()
	);

	server.registerTool(
		'list_skeletons',
		{
			title: 'List skeletons',
			description: 'Lists the skeleton library (id, name, updatedAt) for instantiating reports.',
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		() => listSkeletonsTool(scope)
	);

	server.registerTool(
		'get_skeleton',
		{
			title: 'Get skeleton',
			description:
				'Returns one skeleton with its full document. An unknown id is a not-found error result.',
			inputSchema: { id: z.string().uuid().describe('The skeleton id (UUID).') },
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		({ id }) => getSkeletonTool(id, scope)
	);

	server.registerTool(
		'duplicate_report',
		{
			title: 'Duplicate report',
			description:
				'Creates a new draft from a copy of a report, published or not, and records the source ' +
				'as its previous issue. Returns the new draft.',
			inputSchema: { id: reportIdArg },
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		({ id }) => duplicateReportTool(id, scope)
	);

	server.registerTool(
		'approve_outline',
		{
			title: 'Approve an edited outline',
			description:
				'Checks an outline you edited and returns { outline, outlineHash } for generate_report. ' +
				'Not needed for an unedited outline. Makes no model call and writes nothing.',
			inputSchema: { outline: outlineArg },
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		(input) => approveOutlineTool(input)
	);

	server.registerTool(
		'list_reports',
		{
			title: 'List reports',
			description:
				'Lists a page of reports (id, title, status, updatedAt), most recently updated first. ' +
				'Returns { items, nextCursor }; pass a non-null nextCursor back as `cursor` to fetch ' +
				'the next page (null means the last page).',
			inputSchema: {
				cursor: z
					.string()
					.optional()
					.describe('The nextCursor from a prior page; omit to start from the newest.')
			},
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		(input) => listReportsTool(input, scope)
	);

	server.registerTool(
		'get_report',
		{
			title: 'Get report',
			description:
				'Returns one full report (draft document, published snapshot, status, timestamps) ' +
				'by id. An unknown id is a not-found error result.',
			// Validated as a UUID at the SDK tool boundary (defense in depth): a
			// malformed id is rejected before the handler runs, mirroring the
			// service's UUID_PATTERN 404 one layer earlier. A valid-but-unknown id
			// still reaches the service and surfaces its 404 as an isError result.
			inputSchema: { id: z.string().uuid().describe('The report id (UUID).') },
			annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }
		},
		({ id }) => getReportTool(id, scope)
	);

	// Write tools (story 5.2): readOnlyHint:false; delete carries destructiveHint.
	// Each delegates to the EXACT service the REST endpoint calls (AR5 parity); the
	// document arg is permissive and the SERVICE validates it (FR2 422 with errors[]).

	server.registerTool(
		'create_report',
		{
			title: 'Create report',
			description:
				'Creates a draft report from a `document`, from a saved skeleton (`skeletonId`), or as ' +
				'a blank starter with an optional `title`. Returns the created report. ' +
				'An invalid document is a validation error result carrying the actionable errors[].',
			inputSchema: {
				skeletonId: z
					.string()
					.uuid()
					.optional()
					.describe(
						'Skeleton to start from (UUID, see list_skeletons); ignored if document given.'
					),
				title: z
					.string()
					.optional()
					.describe('Title for the blank starter (ignored if document given).'),
				document: documentArg.optional()
			},
			// Not idempotent: each call mints a new report (a fresh id).
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		(input) => createReportTool(input, scope)
	);

	server.registerTool(
		'update_report',
		{
			title: 'Update report',
			description:
				'Updates a draft report by id. Supply `title`, `document`, or both (both -> the title ' +
				'is merged into the document and written atomically under one concurrency guard). ' +
				'Pass `expectedUpdatedAt` (the updatedAt you last saw) to opt into optimistic ' +
				'concurrency: a stale value is a conflict error. An invalid document carries errors[].',
			inputSchema: {
				id: reportIdArg,
				title: z
					.string()
					.optional()
					.describe('New title (wins over document.title when both are present).'),
				document: documentArg.optional(),
				expectedUpdatedAt: expectedUpdatedAtArg.optional()
			},
			// Idempotent given the same inputs and an unchanged report; the guard makes
			// a stale re-apply a conflict rather than a silent overwrite.
			annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false }
		},
		(input) => updateReportTool(input, scope)
	);

	server.registerTool(
		'publish_report',
		{
			title: 'Publish report',
			description:
				'Freezes the draft into the published snapshot. Idempotent on an already-published ' +
				'report. Optional `expectedUpdatedAt` opts into the optimistic-concurrency conflict. ' +
				'An invalid draft is a validation error result carrying the actionable errors[].',
			inputSchema: { id: reportIdArg, expectedUpdatedAt: expectedUpdatedAtArg.optional() },
			annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false }
		},
		(input) => publishReportTool(input, scope)
	);

	server.registerTool(
		'unpublish_report',
		{
			title: 'Unpublish report',
			description:
				'Reverts a published report to an editable draft and clears its snapshot. Idempotent ' +
				'on a draft. Takes no concurrency token (reverting to draft is not a lost-update hazard).',
			inputSchema: { id: reportIdArg },
			annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false }
		},
		({ id }) => unpublishReportTool(id, scope)
	);

	server.registerTool(
		'delete_report',
		{
			title: 'Delete report',
			description:
				'Deletes a draft report by id. A published report refuses with a conflict error ' +
				'(unpublish it first). This is destructive and cannot be undone.',
			inputSchema: { id: reportIdArg },
			annotations: {
				readOnlyHint: false,
				destructiveHint: true,
				idempotentHint: false,
				openWorldHint: false
			}
		},
		({ id }) => deleteReportTool(id, scope)
	);

	// Data-push tool (deferred Epic 5 follow-up): the FR13/14/15 parity of the REST
	// POST /api/v1/data-sets. Delegates to the EXACT ingestion + binding services
	// the REST push calls (AR5 parity). The file arrives as a `content` string (MCP
	// is JSON-RPC, not a raw-body transport); the service validates and parses it,
	// so an unparseable body / published target / unknown report surfaces the same
	// problem-details the REST push returns.
	server.registerTool(
		'push_data_set',
		{
			title: 'Push a data set',
			description:
				'Pushes CSV or JSON data through the same ingestion + binding pipeline the workspace ' +
				'upload and the REST data-set push use. With a `reportId` the matching draft report ' +
				'auto-rebinds and the result carries the per-block binding diagnostics + summary; ' +
				'without one the data set is stored unbound. The data goes in `content` as text; ' +
				'`format` declares how to parse it. A published target is a conflict error; an ' +
				'unparseable body is a validation error result.',
			inputSchema: {
				content: z.string().describe('The data file contents as text (CSV or JSON).'),
				format: z
					.enum(['csv', 'json'])
					.describe('How to parse `content`: `csv` or `json` (matches the REST push).'),
				reportId: z
					.string()
					.uuid()
					.optional()
					.describe('Target draft report to bind the data onto (UUID); omit to store unbound.'),
				filename: z
					.string()
					.optional()
					.describe('A label for the data set (metadata only; stored bytes use a UUID name).')
			},
			// Not idempotent: each call mints a new data set (a fresh id) and re-runs the
			// rebind. Not destructive: it adds a data set and re-resolves bound blocks,
			// it does not delete anything.
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		(input) => pushDataSetTool(input, scope)
	);

	server.registerTool(
		'upload_image',
		{
			title: 'Upload an image',
			description:
				'Stores a PNG, JPEG, GIF or WebP image (10 MB maximum) and returns { asset }. Use ' +
				'`asset.id` as the `assetId` of an image block. SVG is refused.',
			inputSchema: {
				contentBase64: z.string().describe('The image file bytes, base64-encoded.'),
				filename: z.string().max(300).optional().describe('A label for the image (metadata only).')
			},
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		(input) => uploadImageTool(input, scope)
	);

	// Outline-first generation tools (item 18: the FR32 parity of the workspace
	// generate flow, which Epic 5 kept workspace-only). Both delegate to the EXACT
	// two-stage generation service the workspace drives; both AI gates are asserted
	// inside the service (a disabled instance is the 503 tool error, no call). The
	// fill is bound to the approved outline by its hash (a mismatch is the 409 before
	// any LLM call) and writes through the same owner-scoped validate-on-write.
	server.registerTool(
		'generate_outline',
		{
			title: 'Generate a report outline',
			description:
				'Stage 1 of outline-first generation: from an `intent` (optionally grounded on a ' +
				'`skeletonId` and/or `dataSetId`), the model proposes a bounded outline (sections + ' +
				'per-block intents). Returns { outline, outlineHash }; review the outline, then pass ' +
				'it back with its hash to generate_report. Requires AI generation configured and ' +
				'enabled (otherwise a disabled error). Writes nothing.',
			inputSchema: {
				intent: z.string().describe('What the report should cover (the narrative to follow).'),
				skeletonId: z
					.string()
					.uuid()
					.optional()
					.describe('Optional skeleton to ground the outline structure on (UUID).'),
				dataSetId: z
					.string()
					.uuid()
					.optional()
					.describe('Optional data set whose fields ground the outline (UUID).')
			},
			// Not idempotent: a fresh model call each time. Read-only in that it writes
			// no report, but it issues a metered LLM call, so not annotated readOnly.
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		(input) => generateOutlineTool(input, scope)
	);

	server.registerTool(
		'generate_report',
		{
			title: 'Fill an approved outline into a report',
			description:
				'Stage 2 of outline-first generation: fills the APPROVED `outline` (with its ' +
				'`outlineHash` from generate_outline) into a schema-valid draft. With a `reportId` it ' +
				'replaces that draft (a published report or stale `expectedUpdatedAt` is a conflict); ' +
				'without one it seeds a fresh draft. A mismatched `outlineHash` (the outline was edited ' +
				'after approval) is a conflict BEFORE any LLM call; an invalid model document carries ' +
				'the actionable errors[] and the draft is untouched. Requires AI generation enabled.',
			inputSchema: {
				outline: outlineArg,
				outlineHash: z
					.string()
					.describe('The hash generate_outline returned for the approved outline.'),
				reportId: z
					.string()
					.uuid()
					.optional()
					.describe('Target draft report to fill (UUID); omit to seed a fresh draft.'),
				skeletonId: z.string().uuid().optional().describe('Optional grounding skeleton (UUID).'),
				dataSetId: z.string().uuid().optional().describe('Optional grounding data set (UUID).'),
				expectedUpdatedAt: expectedUpdatedAtArg.optional()
			},
			// Not idempotent: each call issues a fresh LLM fill and writes a document.
			annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
		},
		(input) => fillOutlineTool(input, scope)
	);

	return server;
}
