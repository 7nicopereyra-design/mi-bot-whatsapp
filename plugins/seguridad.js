const { exec } = require("child_process");
const fs = require("fs");

function run(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 25000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout.trim());
    });
  });
}

const handler = async (message, sock, reply, isGroup, body) => {
  const jid = message.key.remoteJid;
  const cmd = body.trim().split(/\s+/)[0].toLowerCase();
  const arg = body.trim().split(/\s+/)[1]?.toLowerCase() || "";

  try {
    if (cmd === "#bateria") {
      const raw = await run("termux-battery-status");
      const b = JSON.parse(raw);
      return reply(
        "🔋 *Estado de la batería*\n" +
        "• Nivel: *" + b.percentage + "%*\n" +
        "• Estado: " + b.status + " (" + b.plugged + ")\n" +
        "• Temperatura: " + b.temperature + "°C\n" +
        "• Salud: " + b.health
      );
    }

    if (cmd === "#ubicacion") {
      await reply("🛰️ Obteniendo ubicación GPS (puede tardar 10 seg)...");
      let raw;
      try {
        raw = await run("termux-location -p gps -r once");
      } catch {
        raw = await run("termux-location -p network -r once");
      }
      if (!raw) throw new Error("No se pudo obtener señal GPS. Revisá que la ubicación del teléfono esté activada.");
      const loc = JSON.parse(raw);
      return reply(
        "📍 *Ubicación actual del teléfono*\n" +
        "• Precisión: ~" + Math.round(loc.accuracy) + " metros\n" +
        "• Mapa: https://https://google.com/?q=" + loc.latitude + "," + loc.longitude
      );
    }

    if (cmd === "#camara") {
      const camId = (arg === "frontal" || arg === "1") ? "1" : "0";
      const file = "/data/data/com.termux/files/home/cam_temp.jpg";
      await reply("📸 Sacando foto (" + (camId === "1" ? "frontal" : "trasera") + ")...");
      await run("termux-camera-photo -c " + camId + " " + file);
      const buffer = fs.readFileSync(file);
      fs.unlinkSync(file);
      return sock.sendMessage(jid, { image: buffer, caption: "📷 Foto remota (" + (camId === "1" ? "frontal" : "trasera") + ")" }, { quoted: message });
    }

    if (cmd === "#linterna") {
      const estado = (arg === "on" || arg === "prender") ? "on" : "off";
      await run("termux-torch " + estado);
      return reply("🔦 Linterna: *" + estado.toUpperCase() + "*");
    }
  } catch (err) {
    return reply("⚠️ Error: " + err.message);
  }
};

module.exports = {
  command: "#bateria",
  aliases: ["#ubicacion", "#camara", "#linterna"],
  ownerOnly: true,
  handler
};
