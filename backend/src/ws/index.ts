import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';

let wss: WebSocketServer | null = null;

/**
 * Initializes the shared WebSocket server used for run progress events.
 */
export function initWebSocketServer(server: HttpServer): void {
  if (wss) {
    return;
  }

  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'connection.ready', message: 'AgentQA websocket connected' }));
  });
}

/**
 * Broadcasts one JSON-serializable event to all connected clients.
 */
export function broadcastEvent(event: Record<string, unknown>): void {
  if (!wss) {
    return;
  }

  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
