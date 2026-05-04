const moment = require("moment-timezone");
const config = require("../config");

const tz = config.timezone;

function rupiah(n) {
  return "Rp " + Number(n).toLocaleString("id-ID");
}

function genInvoice() {
  const date = moment().tz(tz).format("YYMMDD");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV/${date}/${rand}`;
}

function fmtDate(ts) {
  return moment(ts).tz(tz).format("DD/MM/YYYY HH:mm");
}

function isOwner(jid) {
  const num = jid.split("@")[0];
  return config.owners.includes(num);
}

function uptime(start) {
  const sec = Math.floor((Date.now() - start) / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${d}h ${h}j ${m}m ${s}d`;
}

function box(title, content) {
  const line = "━━━━━━━━━━━━━━━━━━━━";
  return `╭─「 *${title}* 」\n│\n${content.split("\n").map(l => `│ ${l}`).join("\n")}\n│\n╰─${line}`;
}

function genReferralCode(jid) {
  const num = jid.split("@")[0].slice(-4);
  return `REF${num}${Math.floor(100 + Math.random() * 900)}`;
}

function parseArgs(text, prefix) {
  const body = text.slice(prefix.length).trim();
  const parts = body.split(/\s+/);
  return { cmd: (parts[0] || "").toLowerCase(), args: parts.slice(1), raw: body };
}

module.exports = { rupiah, genInvoice, fmtDate, isOwner, uptime, box, genReferralCode, parseArgs };
