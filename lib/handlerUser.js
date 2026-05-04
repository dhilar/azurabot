const { Products, Orders, Users, Reviews } = require("./database");
const { rupiah, genInvoice, fmtDate } = require("./utils");
const { menu, productDetail, payment, invoice, autoReply } = require("./messages");
const config = require("../config");

// ====== USER COMMANDS (prefix .) ======
async function handleUser({ sock, m, jid, sender, text, cmd, args, raw, isGroup }) {
  const reply = (txt, extra = {}) => sock.sendMessage(jid, { text: txt, ...extra }, { quoted: m });

  // pastikan user terdaftar
  const user = Users.get(sender);
  if (!user.name && m.pushName) Users.update(sender, { name: m.pushName });

  switch (cmd) {
    case "menu":
    case "help":
    case "list":
      return reply(menu(config.botName));

    case "produk":
    case "product": {
      if (!args[0]) return reply("⚠️ Format: .produk [kode]\nContoh: .produk netflix");
      return reply(productDetail(args[0]));
    }

    case "order": {
      if (args.length < 2) return reply("⚠️ Format: *.order [kode] [varian]* [jumlah]\nContoh: .order netflix 1bulan 1");
      const p = Products.get(args[0]);
      if (!p) return reply(`❌ Produk *${args[0]}* tidak ditemukan.`);
      const varName = args[1].toLowerCase();
      const v = p.variants?.[varName];
      if (!v) return reply(`❌ Varian *${args[1]}* tidak ada.\nVarian tersedia: ${Object.keys(p.variants || {}).join(", ")}`);
      const qty = parseInt(args[2]) || 1;
      if (v.stock < qty) return reply(`❌ Stok tidak cukup. Tersedia: ${v.stock}`);

      const inv = genInvoice();
      const order = {
        invoice: inv,
        userJid: sender,
        userName: m.pushName || "User",
        productKey: p.key,
        productName: p.name,
        variant: varName,
        qty,
        price: v.price,
        total: v.price * qty,
        status: "pending",
        createdAt: Date.now(),
        expireAt: Date.now() + config.orderExpireMinutes * 60 * 1000,
        paidAt: null,
        completedAt: null,
        proof: null
      };
      Orders.create(order);
      return reply(invoice(order));
    }

    case "payment":
    case "pay":
      return reply(payment());

    case "confirm": {
      if (!args[0]) return reply("⚠️ Format: .confirm [invoice]\nBoleh sertakan foto bukti.");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Invoice tidak ditemukan.");
      if (o.userJid !== sender) return reply("❌ Order ini bukan milik Anda.");
      if (o.status === "expired") return reply("❌ Order sudah expired.");
      if (o.status === "completed") return reply("✅ Order sudah selesai.");
      Orders.update(o.invoice, { status: "paid", paidAt: Date.now() });

      // notif owner
      for (const own of config.owners) {
        const ownJid = own + "@s.whatsapp.net";
        await sock.sendMessage(ownJid, {
          text: `🔔 *KONFIRMASI PEMBAYARAN*\n\nInv: *${o.invoice}*\nUser: ${o.userName}\nProduk: ${o.productName} (${o.variant})\nTotal: ${rupiah(o.total)}\n\nProses: #p ${o.invoice}\nCancel: #c ${o.invoice}`
        }).catch(() => {});
      }
      return reply(`✅ Konfirmasi diterima!\nInvoice: *${o.invoice}*\nMenunggu verifikasi admin...`);
    }

    case "status": {
      if (!args[0]) return reply("⚠️ Format: .status [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Invoice tidak ditemukan.");
      return reply(
        `🧾 *STATUS ORDER*\n\nInvoice: ${o.invoice}\nProduk: ${o.productName} (${o.variant})\nJumlah: ${o.qty}\nTotal: ${rupiah(o.total)}\nStatus: *${o.status.toUpperCase()}*\nTanggal: ${fmtDate(o.createdAt)}`
      );
    }

    case "cancel": {
      if (!args[0]) return reply("⚠️ Format: .cancel [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Invoice tidak ditemukan.");
      if (o.userJid !== sender) return reply("❌ Bukan order Anda.");
      if (["completed", "cancelled", "refund"].includes(o.status)) return reply(`❌ Order sudah ${o.status}.`);
      Orders.update(o.invoice, { status: "cancelled" });
      return reply(`✅ Order *${o.invoice}* dibatalkan.`);
    }

    case "history":
    case "riwayat": {
      const list = Orders.byUser(sender).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
      if (!list.length) return reply("📭 Belum ada riwayat transaksi.");
      let txt = `📜 *RIWAYAT TRANSAKSI* (10 terakhir)\n\n`;
      for (const o of list) {
        txt += `• ${o.invoice}\n  ${o.productName} (${o.variant}) — ${rupiah(o.total)}\n  Status: ${o.status} | ${fmtDate(o.createdAt)}\n\n`;
      }
      return reply(txt);
    }

    case "saldo":
    case "balance":
      return reply(`💰 Saldo Anda: *${rupiah(user.balance)}*\nTotal order: ${user.totalOrder}\nTotal belanja: ${rupiah(user.totalSpent)}`);

    case "ref":
    case "referral": {
      if (!user.referralCode) {
        const { genReferralCode } = require("./utils");
        const code = genReferralCode(sender);
        Users.update(sender, { referralCode: code });
        user.referralCode = code;
      }
      return reply(`🎁 *PROGRAM REFERRAL*\n\nKode kamu: *${user.referralCode}*\nKomisi: ${rupiah(user.commission)}\n\nBagikan kode ini! Setiap user baru pakai kodemu, kamu dapat 5% komisi dari order pertama mereka.\n\nUser baru pakai: .pakairef [kode]`);
    }

    case "pakairef": {
      if (!args[0]) return reply("⚠️ Format: .pakairef [kode]");
      if (user.referredBy) return reply("❌ Sudah pakai kode referral.");
      const all = Users.all();
      const refUser = Object.values(all).find(u => u.referralCode === args[0].toUpperCase());
      if (!refUser) return reply("❌ Kode referral tidak valid.");
      if (refUser.jid === sender) return reply("❌ Tidak bisa pakai kode sendiri.");
      Users.update(sender, { referredBy: refUser.jid });
      return reply(`✅ Berhasil pakai kode *${args[0]}*!`);
    }

    case "review": {
      if (args.length < 3) return reply("⚠️ Format: .review [kode] [bintang 1-5] [komentar]");
      const p = Products.get(args[0]);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      const star = parseInt(args[1]);
      if (isNaN(star) || star < 1 || star > 5) return reply("❌ Bintang harus 1-5.");
      const comment = args.slice(2).join(" ");
      Reviews.add(p.key, { user: m.pushName || "Anon", jid: sender, star, comment });
      return reply(`⭐ Terima kasih review-nya!\n${"⭐".repeat(star)} — ${comment}`);
    }

    case "reviews": {
      if (!args[0]) return reply("⚠️ Format: .reviews [kode produk]");
      const p = Products.get(args[0]);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      const list = Reviews.get(p.key);
      if (!list.length) return reply("📭 Belum ada review.");
      const avg = (list.reduce((a, r) => a + r.star, 0) / list.length).toFixed(1);
      let txt = `⭐ *REVIEW ${p.name}*\nRating: ${avg}/5 (${list.length} review)\n\n`;
      for (const r of list.slice(-5)) {
        txt += `${"⭐".repeat(r.star)} — ${r.user}\n"${r.comment}"\n\n`;
      }
      return reply(txt);
    }

    default:
      return null;
  }
}

module.exports = { handleUser, autoReply };
