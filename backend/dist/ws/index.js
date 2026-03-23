"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initWebSocketServer = initWebSocketServer;
exports.broadcastEvent = broadcastEvent;
const ws_1 = require("ws");
let wss = null;
/**
 * Initializes the shared WebSocket server used for run progress events.
 */
function initWebSocketServer(server) {
    if (wss) {
        return;
    }
    wss = new ws_1.WebSocketServer({ server, path: '/ws' });
    wss.on('connection', (socket) => {
        socket.send(JSON.stringify({ type: 'connection.ready', message: 'AgentQA websocket connected' }));
    });
}
/**
 * Broadcasts one JSON-serializable event to all connected clients.
 */
function broadcastEvent(event) {
    if (!wss) {
        return;
    }
    const payload = JSON.stringify(event);
    for (const client of wss.clients) {
        if (client.readyState === ws_1.WebSocket.OPEN) {
            client.send(payload);
        }
    }
}
//# sourceMappingURL=index.js.map