const { rupiah, box } = require("./utils");
const config = require("../config");
const { Products } = require("./database");

function menu(botName) {
  const products = Products.all();
  let txt = `╭─「 *${botName}* 」\n│ Selamat datang di Store Premium!\n╰─━━━━━━━━━━━━━━━━━━\n\n`;

  // group by category
  const cats = {};
  for (const [key, p] of Object.entries(products)) {
    const c = p.category || "Lainnya";
    if (!cats[c]) cats[c] = [];
    cats[c].push({ key, ...p });
  }

  for (const [cat, list] of Object.entries(cats)) {
    txt += `📂 *${cat.toUpperCase()}*\n`;
    for (const p of list) {
      txt += `  ${p.emoji || "📦"} *${p.name}* \`[${p.key}]\`\n`;
      for (const [vn, v] of Object.entries(p.variants || {})) {
        const stockTag = v.stock > 0 ? `✅ ${v.stock}` : `❌ Habis`;
        txt += `     • ${vn} — ${rupiah(v.price)} (${stockTag})\n`;
      }
    }
    txt += "\n";
  }

  txt += `━━━━━━━━━━━━━━━━━━━━\n`;
  txt += `📋 *MENU PERINTAH*\n`;
  txt += `• .menu — Daftar produk\n`;
  txt += `• .produk [kode] — Detail produk\n`;
  txt += `• .order [kode] [varian] — Order produk\n`;
  txt += `• .payment — Metode pembayaran\n`;
  txt += `• .confirm [invoice] — Konfirmasi bayar\n`;
  txt += `• .status [invoice] — Cek status order\n`;
  txt += `• .cancel [invoice] — Batalkan order\n`;
  txt += `• .history — Riwayat transaksi\n`;
  txt += `• .saldo — Cek saldo\n`;
  txt += `• .ref — Kode referral saya\n`;
  txt += `• .review [kode] [bintang] [komentar]\n`;
  txt += `\n💬 Atau ketik: harga, cara order, pembayaran`;
  return txt;
}

function productDetail(key) {
  const p = Products.get(key);
  if (!p) return `❌ Produk *${key}* tidak ditemukan.`;
  let txt = `╭─「 ${p.emoji} *${p.name}* 」\n│\n`;
  txt += `│ 📂 Kategori: ${p.category}\n`;
  if (p.aliases?.length) txt += `│ 🏷️ Alias: ${p.aliases.join(", ")}\n`;
  txt += `│\n│ *VARIAN:*\n`;
  for (const [vn, v] of Object.entries(p.variants || {})) {
    txt += `│ • *${vn}* — ${rupiah(v.price)}\n`;
    if (v.desc) txt += `│   ${v.desc}\n`;
    txt += `│   Stok: ${v.stock > 0 ? "✅ " + v.stock : "❌ Habis"}\n`;
  }
  if (p.snk) txt += `│\n│ *S&K:*\n${p.snk.split("\n").map(l => `│ ${l}`).join("\n")}\n`;
  txt += `│\n│ Order: .order ${p.key} [varian]\n╰─━━━━━━━━━━━━━━━━━━`;
  return txt;
}

function payment(extra = "") {
  return `╭─「 💳 *METODE PEMBAYARAN* 」
│
│ 📲 *QRIS* (Semua e-wallet)
│ → Scan gambar QRIS yang dikirim
│
│ 💰 *DANA*
│ Nomor: *${config.payment.dana.number}*
│ a/n: ${config.payment.dana.name}
│
│ 🏦 *BANK BCA*
│ Rek: *${config.payment.bca.number}*
│ a/n: ${config.payment.bca.name}
│
│ ⚠️ Setelah transfer, konfirmasi:
│ .confirm [invoice]
│ (boleh sertakan foto bukti)
│
╰─━━━━━━━━━━━━━━━━━━${extra ? "\n\n" + extra : ""}`;
}

function invoice(order) {
  const { fmtDate } = require("./utils");
  return `╭─「 🧾 *INVOICE* 」
│
│ No: *${order.invoice}*
│ Tanggal: ${fmtDate(order.createdAt)}
│
│ 📦 Produk: ${order.productName}
│ 🏷️ Varian: ${order.variant}
│ 🔢 Jumlah: ${order.qty}
│ 💵 Harga: ${rupiah(order.price)}
│ ─────────────────
│ *TOTAL: ${rupiah(order.total)}*
│
│ ⏰ Bayar sebelum:
│ ${fmtDate(order.expireAt)}
│
│ Status: *${order.status.toUpperCase()}*
╰─━━━━━━━━━━━━━━━━━━

${payment(`📌 Konfirmasi: .confirm ${order.invoice}`)}`;
}

function autoReply(text) {
  const t = text.toLowerCase();
  if (/\b(harga|price|berapa)\b/.test(t)) return "💰 Cek daftar harga lengkap dengan ketik *.menu*";
  if (/\b(cara order|cara pesan|how to order)\b/.test(t))
    return `📝 *CARA ORDER:*\n\n1. Ketik *.menu* untuk lihat produk\n2. Ketik *.order [kode] [varian]*\n   Contoh: .order netflix 1bulan\n3. Bot kirim invoice & detail bayar\n4. Transfer ke metode pilihan\n5. Konfirmasi: *.confirm [invoice]*\n6. Tunggu admin proses ✅`;
  if (/\b(pembayaran|bayar|payment|transfer)\b/.test(t)) return payment();
  if (/\b(status|cek order)\b/.test(t)) return "📊 Cek status: *.status [invoice]*\nRiwayat: *.history*";
  if (/\b(admin|owner|cs)\b/.test(t)) return `📞 Owner: wa.me/${config.owners[0]}`;
  if (/\b(halo|hai|hi|hello|menu|assalam)\b/.test(t)) return "👋 Halo! Ketik *.menu* untuk mulai belanja 🛒";
  return null;
}

module.exports = { menu, productDetail, payment, invoice, autoReply };
