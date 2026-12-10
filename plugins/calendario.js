'use strict';

const cron = require('node-cron');
const fs = require('fs');
const path = './eventos.json';

if (!fs.existsSync(path)) {
    fs.writeFileSync(path, JSON.stringify([], null, 2));
}

let sockGlobal = null;
let cronIniciado = false;

const iniciarCron = () => {
    if (cronIniciado) return;
    cronIniciado = true;

    cron.schedule('* * * * *', async () => {
        if (!sockGlobal) return;

        const ahora = new Date().toLocaleString('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit', hour12: false
        }).replace(',', '').trim();

        let eventos = [];
        try {
            eventos = JSON.parse(fs.readFileSync(path, 'utf8'));
        } catch (e) {
            return;
        }

        let restantes = [];
        let huboCambios = false;

        for (const ev of eventos) {
            if (ev.fechaHora === ahora) {
                huboCambios = true;
                try {
                    await sockGlobal.sendMessage(ev.chatId, {
                        text: `⏰ *RECORDATORIO PROGRAMADO*\n\n📌 ${ev.mensaje}`
                    });
                } catch (err) {
                    console.error('Error enviando recordatorio:', err);
                }
            } else {
                restantes.push(ev);
            }
        }

        if (huboCambios) {
            fs.writeFileSync(path, JSON.stringify(restantes, null, 2));
        }
    });
};

const handler = async (message, sock, reply) => {
    sockGlobal = sock;
    iniciarCron();

    const texto = (
        message.message?.conversation ||
        message.message?.extendedTextMessage?.text ||
        ''
    ).trim();

    const chatId = message.key.remoteJid;
    const partes = texto.split(/\s+/);

    if (partes[1] === 'ver') {
        const eventos = JSON.parse(fs.readFileSync(path, 'utf8'));
        const misEventos = eventos.filter(e => e.chatId === chatId);

        if (misEventos.length === 0) {
            return reply('📅 *No tienes recordatorios pendientes.*');
        }

        let lista = '📅 *TUS RECORDATORIOS PENDIENTES:*\n\n';
        misEventos.forEach((ev, i) => {
            lista += `${i + 1}. 🕒 *${ev.fechaHora}*\n   📌 ${ev.mensaje}\n\n`;
        });
        return reply(lista.trim());
    }

    if (partes.length < 4) {
        return reply(
            '❌ *Formato incorrecto*\n\n' +
            'Para guardar:\n' +
            '`#agendar DD/MM/AAAA HH:MM Mensaje`\n\n' +
            'Para ver guardados:\n' +
            '`#agendar ver`'
        );
    }

    const fecha = partes[1];
    const hora = partes[2];
    const mensaje = partes.slice(3).join(' ');

    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) {
        return reply('⚠️ Revisa el formato.\nDebe ser: `DD/MM/AAAA HH:MM`\nEjemplo: `#agendar 09/12/2026 20:15 Comprar pan`');
    }

    const eventos = JSON.parse(fs.readFileSync(path, 'utf8'));
    eventos.push({
        chatId,
        fechaHora: `${fecha} ${hora}`,
        mensaje
    });

    fs.writeFileSync(path, JSON.stringify(eventos, null, 2));
    return reply(`✅ *Recordatorio guardado*\n\n📅 *Fecha:* ${fecha}\n⏰ *Hora:* ${hora}\n📌 *Nota:* ${mensaje}`);
};

module.exports = { command: '#agendar', handler };
