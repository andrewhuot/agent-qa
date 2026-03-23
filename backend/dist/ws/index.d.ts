import type { Server as HttpServer } from 'http';
/**
 * Initializes the shared WebSocket server used for run progress events.
 */
export declare function initWebSocketServer(server: HttpServer): void;
/**
 * Broadcasts one JSON-serializable event to all connected clients.
 */
export declare function broadcastEvent(event: Record<string, unknown>): void;
//# sourceMappingURL=index.d.ts.map