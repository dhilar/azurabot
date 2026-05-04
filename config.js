// ============================================
// KONFIGURASI BOT - EDIT SESUAI KEBUTUHAN ANDA
// ============================================

module.exports = {
  // Info Bot
  botName: "Store Premium Bot",
  botPrefix: ".",          // Prefix command user (.menu, .order, dst)
  ownerPrefix: "#",        // Prefix command owner (#addproduk, dst)

  // Owner WhatsApp (format: 62xxx tanpa + atau 0)
  // Bisa multiple owner, pisah dengan koma
  owners: [
    "6285138745718"        // GANTI DENGAN NOMOR OWNER
  ],

  // Pembayaran
  payment: {
    qris: "./assets/qris.jpg",   // Letakkan gambar QRIS di folder assets
    dana: {
      number: "085138745718",
      name: "Fadhil Anugrah Riady"
    },
    bca: {
      number: "0740194704",
      name: "Fadhil Anugrah Riady"
    }
  },

  // Aturan
  orderExpireMinutes: 5,         // Order kadaluarsa (menit)
  spamCooldownSeconds: 10,       // Cooldown anti spam (detik)
  backupIntervalHours: 6,        // Auto backup tiap X jam
  timezone: "Asia/Jakarta",

  // Pesan default
  welcome: "👋 Selamat datang @user di grup *@group*!\n\nKetik *.menu* untuk lihat produk.",
  goodbye: "👋 Sampai jumpa @user, terima kasih sudah bergabung!",

  // Database files
  files: {
    products: "./data/products.json",
    orders: "./data/orders.json",
    users: "./data/users.json",
    settings: "./data/settings.json",
    reviews: "./data/reviews.json"
  }
};
