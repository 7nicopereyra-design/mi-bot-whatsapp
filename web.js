const http = require("http");
const fs = require("fs");
http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
  const qr = fs.existsSync("qr.txt") ? fs.readFileSync("qr.txt", "utf8").trim() : "";
  if (qr.startsWith("http")) {
    const imgUrl = "https://qrserver.com" + encodeURIComponent(qr);
    res.end(`<body style="background:#111;color:#fff;text-align:center;font-family:sans-serif;padding:20px"><h2>Escanea este QR</h2><img src="${imgUrl}" style="border:10px solid #fff"><br><br><a href="${qr}" style="background:#25D366;color:#000;padding:15px 25px;text-decoration:none;border-radius:8px;font-weight:bold;display:inline-block">O toca aquí para vincular directo</a><script>setTimeout(()=>location.reload(),20000)</script></body>`);
  } else {
    res.end('<body style="background:#111;color:#fff;text-align:center;padding:40px"><h1>Bot conectado y funcionando!</h1></body>');
  }
}).listen(process.env.PORT || 3000);
