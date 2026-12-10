const https = require("https");

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { family: 4, headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
      let data = "";
      res.on("data", (c) => data += c);
      res.on("end", () => resolve(data));
    }).on("error", reject);
  });
}

const handler = async (message, sock, reply, isGroup, body) => {
  const q = body.replace(/^#(foto|buscar)\b/i, "").trim();
  if (!q) return reply("*Uso:* #foto <qué buscás>");
  try {
    const html = await get("https://duckduckgo.com/?q=" + encodeURIComponent(q) + "&iax=images&ia=images");
    const vqdMatch = html.match(/vqd=["']?([^"&']+)/);
    if (!vqdMatch) return reply("No se encontraron resultados.");
    const jsonRaw = await get("https://duckduckgo.com/i.js?l=ar-es&o=json&q=" + encodeURIComponent(q) + "&vqd=" + vqdMatch[1]);
    const results = JSON.parse(jsonRaw).results || [];
    if (!results.length) return reply("No encontré fotos para: " + q);
    const pick = results[0];
    await sock.sendMessage(message.key.remoteJid, { image: { url: pick.image }, caption: "📸 " + (pick.title || q) }, { quoted: message });
  } catch (err) {
    return reply("Error buscando foto: " + err.message);
  }
};

module.exports = { command: "#foto", aliases: ["#buscar"], ownerOnly: false, handler };
