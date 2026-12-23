import { subscribe } from 'node:diagnostics_channel';
import type { IncomingMessage } from 'node:http';
import { declareBodylessApiWrite } from '#lib/server/bodyless-api-writes.ts';

// Published by Node synchronously, before the request reaches the server handler.
subscribe('http.server.request.start', (message) => {
	declareBodylessApiWrite((message as { request: IncomingMessage }).request);
});
