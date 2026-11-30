const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('../utils/ffmpegBin').resolveFfmpegPath();
const { downloadMediaMessage } = require('../utils/baileys');
const { sendReaction, filepathTemp } = require('../utils/common');
const logger = require('../utils/logger');
const { downloadContentFromMessage } = require('../utils/baileys');
const { findSoundStickerAudio } = require('../utils/soundSticker');

ffmpeg.setFfmpegPath(ffmpegPath);

function getStickerTarget(message) {
  const m = message.message;
  if (!m) return null;

  if (m.stickerMessage) return message;

  const ctx = m.extendedTextMessage?.contextInfo;
  if (ctx?.quotedMessage?.stickerMessage) {
    return {
      key: {
        remoteJid: message.key.remoteJid,
        id: ctx.stanzaId,
        fromMe: false,
        participant: ctx.participant,
      },
      message: ctx.quotedMessage,
    };
  }
  return null;
}

async function downloadStickerAudio(target) {
  const audioMsg = target.message.stickerMessage.audioMessage || findSoundStickerAudio(target.key.id);
  if (!audioMsg?.mediaKey) return null;
  try {
    const stream = await downloadContentFromMessage(audioMsg, 'audio');
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    return buf.length ? buf : null;
  } catch (err) {
    logger.warn('[#tomp4] No se pudo bajar el audio del sticker: ' + err.message);
    return null;
  }
}

function convertToMp4(inputPath, outputPath, audioPath) {
  return new Promise((resolve, reject) => {
    const cmd = ffmpeg(inputPath);
    if (audioPath) cmd.input(audioPath).outputOptions(['-map 0:v:0', '-map 1:a:0', '-c:a aac', '-b:a 128k']);
    cmd
      .videoFilter('scale=trunc(iw/2)*2:trunc(ih/2)*2')
      .videoCodec('libx264')
      .outputOptions(['-pix_fmt yuv420p', '-movflags +faststart'])
      .toFormat('mp4')
      .on('end', resolve)
      .on('error', reject)
      .save(outputPath);
  });
}

module.exports = {
  command: '#tomp4',
  aliases: ['#stickertovideo', '#s2mp4'],
  handler: async (message, sock, reply) => {
    const chat = message.key.remoteJid;

    const target = getStickerTarget(message);
    if (!target) return reply('Responde a un sticker animado con *#tomp4*.');

    await sendReaction(sock, message, '⏳');

    const inputPath  = filepathTemp('tomp4_in',  '.webp');
    const outputPath = filepathTemp('tomp4_out', '.mp4');
    const audioPath  = filepathTemp('tomp4_audio', '.ogg');

    try {
      const buffer = await downloadMediaMessage(target, 'buffer', {});
      fs.writeFileSync(inputPath, buffer);

      const audio = await downloadStickerAudio(target);
      if (audio) fs.writeFileSync(audioPath, audio);

      await convertToMp4(inputPath, outputPath, audio ? audioPath : null);

      await sock.sendMessage(
        chat,
        audio ? { video: fs.readFileSync(outputPath), mimetype: 'video/mp4' } : { video: fs.readFileSync(outputPath), gifPlayback: true },
        { quoted: message }
      );

      await sendReaction(sock, message, '✅');
    } catch (err) {
      logger.error('Error en #tomp4: ' + err.message);
      await sendReaction(sock, message, '❌');
      reply('No se pudo convertir el sticker. Asegúrate de que sea un sticker animado.');
    } finally {
      for (const p of [inputPath, outputPath, audioPath]) {
        try { fs.unlinkSync(p); } catch {}
      }
    }
  },
};
