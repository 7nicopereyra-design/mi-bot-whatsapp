'use strict';

// Baileys pide los mensajes pendientes en lotes de 100 (socket.js, offline_batch).
// Cuando WhatsApp avisa que hay pendientes, aquí se pide además un lote más grande.
// Si WhatsApp ignora el pedido, la carga queda igual que antes.

const logger = require('./logger');

const DEFAULT_COUNT = 500;

function batchCount() {
  const value = Number(process.env.OFFLINE_BATCH);
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_COUNT;
}

function installOfflineBatch(sock) {
  const count = batchCount();
  if (count <= 100) return;
  sock.ws.on('CB:ib,,offline_preview', () => {
    sock.sendNode({
      tag: 'ib',
      attrs: {},
      content: [{ tag: 'offline_batch', attrs: { count: String(count) } }],
    }).catch(error => logger.warn(`No se pudo pedir el lote extra de pendientes: ${error.message}`));
  });
}

module.exports = { installOfflineBatch };
