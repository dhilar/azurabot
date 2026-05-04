const fs = require("fs");
const path = require("path");
const config = require("../config");

// ====== JSON DB HELPER ======
function read(file) {
  try {
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (e) {
    console.error("DB Read Error:", file, e.message);
    return {};
  }
}

function write(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    return true;
  } catch (e) {
    console.error("DB Write Error:", file, e.message);
    return false;
  }
}

// ====== PRODUCTS ======
const Products = {
  all: () => read(config.files.products),
  get: (key) => {
    const all = Products.all();
    const k = key.toLowerCase();
    if (all[k]) return { key: k, ...all[k] };
    // cari by alias / nama
    for (const [pk, p] of Object.entries(all)) {
      if (p.name?.toLowerCase() === k) return { key: pk, ...p };
      if (p.aliases?.map(a => a.toLowerCase()).includes(k)) return { key: pk, ...p };
    }
    return null;
  },
  add: (key, data) => {
    const all = Products.all();
    all[key.toLowerCase()] = {
      name: data.name || key,
      emoji: data.emoji || "📦",
      category: data.category || "General",
      aliases: data.aliases || [],
      snk: data.snk || "",
      variants: data.variants || {}
    };
    return write(config.files.products, all);
  },
  delete: (key) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p) return false;
    delete all[p.key];
    return write(config.files.products, all);
  },
  update: (key, data) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p) return false;
    all[p.key] = { ...all[p.key], ...data };
    return write(config.files.products, all);
  },
  setVariant: (key, varName, data) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p) return false;
    if (!all[p.key].variants) all[p.key].variants = {};
    all[p.key].variants[varName.toLowerCase()] = {
      price: data.price || 0,
      stock: data.stock ?? 0,
      desc: data.desc || ""
    };
    return write(config.files.products, all);
  },
  delVariant: (key, varName) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p) return false;
    delete all[p.key].variants[varName.toLowerCase()];
    return write(config.files.products, all);
  },
  setStock: (key, varName, qty) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p || !all[p.key].variants[varName.toLowerCase()]) return false;
    all[p.key].variants[varName.toLowerCase()].stock = qty;
    return write(config.files.products, all);
  },
  addStock: (key, varName, qty) => {
    const all = Products.all();
    const p = Products.get(key);
    if (!p || !all[p.key].variants[varName.toLowerCase()]) return false;
    all[p.key].variants[varName.toLowerCase()].stock += qty;
    return write(config.files.products, all);
  }
};

// ====== ORDERS ======
const Orders = {
  all: () => read(config.files.orders),
  get: (inv) => Orders.all()[inv.toUpperCase()] || null,
  create: (data) => {
    const all = Orders.all();
    all[data.invoice] = data;
    return write(config.files.orders, all);
  },
  update: (inv, data) => {
    const all = Orders.all();
    if (!all[inv]) return false;
    all[inv] = { ...all[inv], ...data };
    return write(config.files.orders, all);
  },
  byUser: (jid) => {
    const all = Orders.all();
    return Object.values(all).filter(o => o.userJid === jid);
  },
  pending: () => {
    const all = Orders.all();
    return Object.values(all).filter(o => o.status === "pending" || o.status === "paid");
  }
};

// ====== USERS ======
const Users = {
  all: () => read(config.files.users),
  get: (jid) => {
    const all = Users.all();
    if (!all[jid]) {
      all[jid] = {
        jid,
        name: "",
        balance: 0,
        totalOrder: 0,
        totalSpent: 0,
        referralCode: "",
        referredBy: null,
        commission: 0,
        joinedAt: Date.now()
      };
      write(config.files.users, all);
    }
    return all[jid];
  },
  update: (jid, data) => {
    const all = Users.all();
    if (!all[jid]) Users.get(jid);
    const fresh = read(config.files.users);
    fresh[jid] = { ...fresh[jid], ...data };
    return write(config.files.users, fresh);
  },
  addBalance: (jid, amount) => {
    const u = Users.get(jid);
    Users.update(jid, { balance: (u.balance || 0) + amount });
  }
};

// ====== SETTINGS ======
const Settings = {
  all: () => read(config.files.settings),
  get: (key) => Settings.all()[key],
  set: (key, value) => {
    const all = Settings.all();
    all[key] = value;
    return write(config.files.settings, all);
  }
};

// ====== REVIEWS ======
const Reviews = {
  all: () => read(config.files.reviews),
  add: (productKey, data) => {
    const all = Reviews.all();
    if (!all[productKey]) all[productKey] = [];
    all[productKey].push({
      ...data,
      createdAt: Date.now()
    });
    return write(config.files.reviews, all);
  },
  get: (productKey) => Reviews.all()[productKey] || []
};

// ====== BACKUP ======
function backup() {
  try {
    const dir = `./data/backup/${Date.now()}`;
    fs.mkdirSync(dir, { recursive: true });
    for (const f of Object.values(config.files)) {
      if (fs.existsSync(f)) {
        fs.copyFileSync(f, path.join(dir, path.basename(f)));
      }
    }
    console.log(`✓ Backup saved: ${dir}`);
  } catch (e) {
    console.error("Backup error:", e.message);
  }
}

module.exports = { Products, Orders, Users, Settings, Reviews, backup, read, write };
