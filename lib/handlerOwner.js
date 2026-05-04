const { Products, Orders, Users, Settings, backup } = require("./database");
const { rupiah, fmtDate, uptime } = require("./utils");
const config = require("../config");
const os = require("os");

async function handleOwner({ sock, m, jid, sender, text, cmd, args, raw, isGroup, startTime }) {
  const reply = (txt, extra = {}) => sock.sendMessage(jid, { text: txt, ...extra }, { quoted: m });
  const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const quotedJid = m.message?.extendedTextMessage?.contextInfo?.participant;

  switch (cmd) {
    // ===== PRODUK =====
    case "addproduk": {
      if (!args[0]) return reply("⚠️ #addproduk [nama_kunci] | [emoji] | [kategori]");
      const parts = raw.replace(/^addproduk\s*/i, "").split("|").map(s => s.trim());
      const key = parts[0].toLowerCase().replace(/\s+/g, "");
      Products.add(key, {
        name: parts[0],
        emoji: parts[1] || "📦",
        category: parts[2] || "General"
      });
      return reply(`✅ Produk *${parts[0]}* (kode: ${key}) ditambahkan.`);
    }
    case "delproduk": {
      if (!args[0]) return reply("⚠️ #delproduk [kode]");
      return reply(Products.delete(args[0]) ? `✅ Produk *${args[0]}* dihapus.` : "❌ Tidak ditemukan.");
    }
    case "addalias": {
      if (args.length < 2) return reply("⚠️ #addalias [kode] [alias]");
      const p = Products.get(args[0]);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      const aliases = [...(p.aliases || []), args[1].toLowerCase()];
      Products.update(p.key, { aliases: [...new Set(aliases)] });
      return reply(`✅ Alias *${args[1]}* ditambahkan ke ${p.name}.`);
    }
    case "delalias": {
      if (args.length < 2) return reply("⚠️ #delalias [kode] [alias]");
      const p = Products.get(args[0]);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      Products.update(p.key, { aliases: (p.aliases || []).filter(a => a !== args[1].toLowerCase()) });
      return reply(`✅ Alias dihapus.`);
    }
    case "addvar": {
      if (args.length < 3) return reply("⚠️ #addvar [kode] [varian] [harga] | [deskripsi]");
      const [productKey, varName, price] = args;
      const desc = raw.split("|")[1]?.trim() || "";
      const p = Products.get(productKey);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      Products.setVariant(p.key, varName, { price: parseInt(price) || 0, stock: 0, desc });
      return reply(`✅ Varian *${varName}* (${rupiah(price)}) ditambahkan ke ${p.name}.`);
    }
    case "delvar": {
      if (args.length < 2) return reply("⚠️ #delvar [kode] [varian]");
      Products.delVariant(args[0], args[1]);
      return reply("✅ Varian dihapus.");
    }
    case "setsnk": {
      if (args.length < 2) return reply("⚠️ #setsnk [kode] [teks]");
      const p = Products.get(args[0]);
      if (!p) return reply("❌ Produk tidak ditemukan.");
      const snk = raw.split(/\s+/).slice(2).join(" ");
      Products.update(p.key, { snk });
      return reply(`✅ S&K untuk ${p.name} diperbarui.`);
    }
    case "setstok": {
      if (args.length < 3) return reply("⚠️ #setstok [kode] [varian] [jumlah]");
      const ok = Products.setStock(args[0], args[1], parseInt(args[2]) || 0);
      return reply(ok ? `✅ Stok diset ke ${args[2]}` : "❌ Tidak ditemukan.");
    }
    case "addstok": {
      if (args.length < 3) return reply("⚠️ #addstok [kode] [varian] [jumlah]");
      const ok = Products.addStock(args[0], args[1], parseInt(args[2]) || 0);
      return reply(ok ? `✅ Stok ditambah ${args[2]}` : "❌ Tidak ditemukan.");
    }
    case "cekstok": {
      const all = Products.all();
      let txt = "📊 *STOK PRODUK*\n\n";
      for (const [key, p] of Object.entries(all)) {
        txt += `${p.emoji} *${p.name}* [${key}]\n`;
        for (const [vn, v] of Object.entries(p.variants || {})) {
          txt += `  • ${vn}: ${v.stock > 0 ? "✅ " + v.stock : "❌ Habis"}\n`;
        }
        txt += "\n";
      }
      return reply(txt);
    }

    // ===== ORDER =====
    case "orders": {
      const list = Orders.pending().sort((a, b) => b.createdAt - a.createdAt);
      if (!list.length) return reply("📭 Tidak ada order pending.");
      let txt = `📋 *ORDER PENDING/PAID* (${list.length})\n\n`;
      for (const o of list) {
        txt += `${o.status === "paid" ? "💳" : "⏳"} *${o.invoice}*\n  ${o.productName} (${o.variant}) x${o.qty} — ${rupiah(o.total)}\n  ${o.userName} | ${fmtDate(o.createdAt)}\n\n`;
      }
      return reply(txt);
    }
    case "p": {
      if (!args[0]) return reply("⚠️ #p [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Tidak ditemukan.");
      Orders.update(o.invoice, { status: "processed" });
      // kurangi stok
      Products.addStock(o.productKey, o.variant, -o.qty);
      await sock.sendMessage(o.userJid, { text: `🔄 Order *${o.invoice}* sedang diproses admin. Mohon ditunggu ya!` }).catch(() => {});
      return reply(`✅ Order *${o.invoice}* diproses.`);
    }
    case "d": {
      if (!args[0]) return reply("⚠️ #d [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Tidak ditemukan.");
      Orders.update(o.invoice, { status: "completed", completedAt: Date.now() });
      const u = Users.get(o.userJid);
      Users.update(o.userJid, { totalOrder: (u.totalOrder || 0) + 1, totalSpent: (u.totalSpent || 0) + o.total });
      // komisi referral
      if (u.referredBy && u.totalOrder === 0) {
        const commission = Math.floor(o.total * 0.05);
        const ref = Users.get(u.referredBy);
        Users.update(ref.jid, { commission: (ref.commission || 0) + commission, balance: (ref.balance || 0) + commission });
        await sock.sendMessage(ref.jid, { text: `🎁 Kamu dapat komisi referral *${rupiah(commission)}*!` }).catch(() => {});
      }
      await sock.sendMessage(o.userJid, { text: `✅ Order *${o.invoice}* SELESAI!\n\nProduk: ${o.productName} (${o.variant})\nTotal: ${rupiah(o.total)}\n\nTerima kasih! Jangan lupa review:\n.review ${o.productKey} [bintang] [komentar]` }).catch(() => {});
      return reply(`✅ Order *${o.invoice}* completed & customer dinotifikasi.`);
    }
    case "c": {
      if (!args[0]) return reply("⚠️ #c [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Tidak ditemukan.");
      Orders.update(o.invoice, { status: "cancelled" });
      await sock.sendMessage(o.userJid, { text: `❌ Order *${o.invoice}* dibatalkan oleh admin.` }).catch(() => {});
      return reply(`✅ Order dibatalkan.`);
    }
    case "r": {
      if (!args[0]) return reply("⚠️ #r [invoice]");
      const o = Orders.get(args[0]);
      if (!o) return reply("❌ Tidak ditemukan.");
      Orders.update(o.invoice, { status: "refund" });
      Products.addStock(o.productKey, o.variant, o.qty);
      await sock.sendMessage(o.userJid, { text: `💸 Order *${o.invoice}* di-refund.` }).catch(() => {});
      return reply(`✅ Order di-refund.`);
    }

    // ===== PAYMENT =====
    case "setpay": {
      const txt = raw.replace(/^setpay\s*/i, "");
      Settings.set("paymentInfo", txt);
      return reply("✅ Info payment diperbarui.");
    }

    // ===== GRUP =====
    case "close":
    case "open": {
      if (!isGroup) return reply("❌ Hanya di grup.");
      try {
        await sock.groupSettingUpdate(jid, cmd === "close" ? "announcement" : "not_announcement");
        return reply(cmd === "close" ? "🔒 Grup ditutup." : "🔓 Grup dibuka.");
      } catch { return reply("❌ Bot harus admin grup."); }
    }
    case "tagall":
    case "hta": {
      if (!isGroup) return reply("❌ Hanya di grup.");
      try {
        const meta = await sock.groupMetadata(jid);
        const mentions = meta.participants.map(p => p.id);
        const customMsg = cmd === "hta" ? raw.split(/\s+/).slice(1).join(" ") : "";
        let body = `📣 *TAG ALL*\n${customMsg ? customMsg + "\n\n" : ""}`;
        body += meta.participants.map((p, i) => `${i + 1}. @${p.id.split("@")[0]}`).join("\n");
        return sock.sendMessage(jid, { text: body, mentions });
      } catch { return reply("❌ Gagal tag."); }
    }
    case "mute":
    case "unmute": {
      if (!quotedJid) return reply("⚠️ Reply pesan user yang ingin di-" + cmd);
      const muted = Settings.get("mutedUsers") || {};
      if (cmd === "mute") muted[quotedJid] = true; else delete muted[quotedJid];
      Settings.set("mutedUsers", muted);
      return reply(`✅ User ${cmd}d.`);
    }
    case "welcome":
    case "goodbye": {
      if (!isGroup) return reply("❌ Hanya di grup.");
      const setting = cmd === "welcome" ? "welcomeEnabled" : "goodbyeEnabled";
      const all = Settings.get(setting) || {};
      all[jid] = args[0] === "on";
      Settings.set(setting, all);
      return reply(`✅ ${cmd} ${args[0] === "on" ? "AKTIF" : "MATI"}.`);
    }
    case "setwelcome":
    case "setgoodbye": {
      if (!isGroup) return reply("❌ Hanya di grup.");
      const setting = cmd === "setwelcome" ? "welcomeText" : "goodbyeText";
      const all = Settings.get(setting) || {};
      all[jid] = raw.split(/\s+/).slice(1).join(" ");
      Settings.set(setting, all);
      return reply("✅ Pesan disimpan. Variabel: @user, @group");
    }

    // ===== SISTEM =====
    case "stats": {
      const orders = Orders.all();
      const list = Object.values(orders);
      const totalRevenue = list.filter(o => o.status === "completed").reduce((a, o) => a + o.total, 0);
      const used = process.memoryUsage().rss / 1024 / 1024;
      return reply(
        `📊 *STATS BOT*\n\n` +
        `🤖 ${config.botName}\n` +
        `⏰ Uptime: ${uptime(startTime)}\n` +
        `🧠 RAM: ${used.toFixed(1)} MB\n` +
        `💻 Platform: ${os.platform()} ${os.arch()}\n` +
        `\n📦 Total produk: ${Object.keys(Products.all()).length}\n` +
        `👥 Total user: ${Object.keys(Users.all()).length}\n` +
        `🧾 Total order: ${list.length}\n` +
        `✅ Completed: ${list.filter(o => o.status === "completed").length}\n` +
        `⏳ Pending: ${list.filter(o => o.status === "pending").length}\n` +
        `💰 Revenue: ${rupiah(totalRevenue)}`
      );
    }
    case "backup":
      backup();
      return reply("✅ Backup selesai.");
    case "addsaldo": {
      if (args.length < 2) return reply("⚠️ #addsaldo [nomor] [jumlah]");
      const targetJid = args[0].replace(/\D/g, "") + "@s.whatsapp.net";
      Users.addBalance(targetJid, parseInt(args[1]) || 0);
      return reply(`✅ Saldo +${rupiah(args[1])} ke ${args[0]}`);
    }
    case "broadcast":
    case "bc": {
      const msg = raw.split(/\s+/).slice(1).join(" ");
      if (!msg) return reply("⚠️ #bc [pesan]");
      const users = Object.keys(Users.all());
      let ok = 0;
      for (const u of users) {
        try { await sock.sendMessage(u, { text: `📢 *BROADCAST*\n\n${msg}` }); ok++; } catch {}
        await new Promise(r => setTimeout(r, 500));
      }
      return reply(`✅ Broadcast ke ${ok}/${users.length} user.`);
    }
    case "restart":
      await reply("🔄 Restarting...");
      setTimeout(() => process.exit(0), 1000);
      return;

    default:
      return null;
  }
}

module.exports = { handleOwner };
