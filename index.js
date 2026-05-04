const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore
} = require("@whiskeysockets/baileys");
const { Boom } = require("@hapi/boom");
const pino = require("pino");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const NodeCache = require("node-cache");

const config = require("./config");
const { Orders, Settings, backup } = require("./lib/database");
const { parseArgs, isOwner } = require("./lib/utils");
const { handleUser, autoReply } = require("./lib/handlerUser");
const { handleOwner } = require("./lib/handlerOwner");

const startTime = Date.now();
const cooldown = new NodeCache({ stdTTL: config.spamCooldownSeconds });

// pastikan folder
["./session", "./logs", "./data", "./assets"].forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("./session");
  const { version } = await fetchLatestBaileysVersion();
  console.log(`🚀 Baileys v${version.join(".")}`);

  const sock = makeWASocket({
    version,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" }))
    },
    browser: ["Store Premium Bot", "Chrome", "1.0.0"],
    generateHighQualityLinkPreview: true
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("\n📱 SCAN QR CODE BERIKUT DENGAN WHATSAPP:\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "close") {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const reconnect = reason !== DisconnectReason.loggedOut;
      console.log(`❌ Connection closed (${reason}). Reconnecting: ${reconnect}`);
      if (reconnect) setTimeout(startBot, 3000);
      else {
        console.log("⚠️ Logged out. Hapus folder ./session lalu start ulang.");
        process.exit(0);
      }
    } else if (connection === "open") {
      console.log("✅ Bot connected to WhatsApp!");
      console.log(`👤 Owner: ${config.owners.join(", ")}`);
    }
  });

  // Welcome / goodbye grup
  sock.ev.on("group-participants.update", async (anu) => {
    const setting = anu.action === "add" ? "welcomeEnabled" : "goodbyeEnabled";
    const textKey = anu.action === "add" ? "welcomeText" : "goodbyeText";
    const enabled = (Settings.get(setting) || {})[anu.id];
    if (!enabled) return;
    try {
      const meta = await sock.groupMetadata(anu.id);
      for (const num of anu.participants) {
        const tmpl = (Settings.get(textKey) || {})[anu.id] || (anu.action === "add" ? config.welcome : config.goodbye);
        const text = tmpl.replace(/@user/g, `@${num.split("@")[0]}`).replace(/@group/g, meta.subject);
        await sock.sendMessage(anu.id, { text, mentions: [num] });
      }
    } catch (e) { console.error("Group event error:", e.message); }
  });

  // Pesan masuk
  sock.ev.on("messages.upsert", async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;

    const jid = m.key.remoteJid;
    const isGroup = jid.endsWith("@g.us");
    const sender = isGroup ? m.key.participant : jid;
    if (!sender) return;

    // muted user check
    const muted = Settings.get("mutedUsers") || {};
    if (muted[sender] && !isOwner(sender)) return;

    const text =
      m.message.conversation ||
      m.message.extendedTextMessage?.text ||
      m.message.imageMessage?.caption ||
      m.message.videoMessage?.caption || "";
    if (!text) return;

    const isOwnerCmd = text.startsWith(config.ownerPrefix);
    const isUserCmd = text.startsWith(config.botPrefix);

    try {
      if (isOwnerCmd && isOwner(sender)) {
        const { cmd, args, raw } = parseArgs(text, config.ownerPrefix);
        await handleOwner({ sock, m, jid, sender, text, cmd, args, raw, isGroup, startTime });
        return;
      }

      if (isUserCmd) {
        // anti spam
        if (cooldown.get(sender)) {
          return sock.sendMessage(jid, { text: `⏳ Tunggu ${config.spamCooldownSeconds} detik antar perintah.` }, { quoted: m });
        }
        cooldown.set(sender, true);

        const { cmd, args, raw } = parseArgs(text, config.botPrefix);
        const handled = await handleUser({ sock, m, jid, sender, text, cmd, args, raw, isGroup });
        if (handled !== null) return;
      }

      // Auto reply (hanya private chat agar tak spam grup)
      if (!isGroup) {
        const auto = autoReply(text);
        if (auto) await sock.sendMessage(jid, { text: auto }, { quoted: m });
      }
    } catch (err) {
      console.error("Handler error:", err);
    }
  });

  return sock;
}

// === SCHEDULED TASKS ===
// Auto-expire orders setiap menit
setInterval(() => {
  const all = Orders.all();
  let expired = 0;
  for (const [inv, o] of Object.entries(all)) {
    if (o.status === "pending" && Date.now() > o.expireAt) {
      Orders.update(inv, { status: "expired" });
      expired++;
    }
  }
  if (expired) console.log(`⏰ ${expired} order(s) expired.`);
}, 60 * 1000);

// Auto backup
setInterval(() => {
  console.log("💾 Running auto backup...");
  backup();
}, config.backupIntervalHours * 60 * 60 * 1000);

// Global error handler
process.on("uncaughtException", err => console.error("Uncaught:", err));
process.on("unhandledRejection", err => console.error("Rejection:", err));

startBot().catch(err => {
  console.error("Fatal:", err);
  process.exit(1);
});
