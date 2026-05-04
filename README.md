# 🤖 WhatsApp Bot Store Premium

Bot WhatsApp lengkap untuk jualan produk digital/fisik dengan sistem order, invoice, payment, dan admin panel.

Built with **Baileys** (`@whiskeysockets/baileys`) + Node.js. Database JSON file, no external DB needed.

---

## 📋 Fitur Utama

### Untuk User (prefix `.`)
- `.menu` — daftar produk lengkap
- `.produk [kode]` — detail produk
- `.order [kode] [varian] [jumlah]` — buat order
- `.payment` — info metode pembayaran
- `.confirm [invoice]` — konfirmasi sudah bayar (boleh kirim foto bukti)
- `.status [invoice]` — cek status order
- `.cancel [invoice]` — batalkan order
- `.history` — riwayat transaksi
- `.saldo` — cek saldo
- `.ref` — kode referral (5% komisi)
- `.review [kode] [bintang] [komentar]` — beri review
- `.reviews [kode]` — lihat review produk

### Untuk Owner (prefix `#`)
**Produk**: `#addproduk`, `#delproduk`, `#addalias`, `#delalias`, `#addvar`, `#delvar`, `#setsnk`, `#setstok`, `#addstok`, `#cekstok`

**Order**: `#orders`, `#p [inv]` (proses), `#d [inv]` (done), `#c [inv]` (cancel), `#r [inv]` (refund)

**Payment**: `#setpay [teks]`

**Grup**: `#close`, `#open`, `#tagall`, `#hta [pesan]`, `#mute` (reply), `#unmute` (reply), `#welcome on/off`, `#goodbye on/off`, `#setwelcome [teks]`, `#setgoodbye [teks]`

**Sistem**: `#stats`, `#backup`, `#restart`, `#addsaldo [nomor] [jumlah]`, `#bc [pesan]` (broadcast)

### Auto Features
- ✅ Auto reconnect saat disconnect
- ✅ Anti spam (cooldown 10 detik per user)
- ✅ Order auto expired setelah 5 menit
- ✅ Auto backup database setiap 6 jam
- ✅ Auto reply FAQ (harga, cara order, pembayaran, dll)
- ✅ Welcome / goodbye message grup
- ✅ Notifikasi otomatis ke owner saat ada konfirmasi bayar
- ✅ Sistem komisi referral 5%

---

## 🚀 Cara Install

### 1. Persiapan
- Install **Node.js v18 atau v20** → https://nodejs.org
- Install **Git** (opsional, untuk clone)
- Punya VPS/PC yang bisa nyala 24/7

### 2. Setup Project
```bash
# Extract zip ke folder, lalu:
cd wa-bot-store-premium
npm install
```

### 3. Konfigurasi
Buka file **`config.js`** dan edit:
```js
owners: ["6285138745718"],  // GANTI dengan nomor WA owner kamu (62xxx)
payment: {
  qris: "./assets/qris.jpg",            // taruh gambar QRIS di folder assets/
  dana: { number: "...", name: "..." },
  bca:  { number: "...", name: "..." }
}
```

### 4. Jalankan Bot
```bash
# Cara biasa
npm start

# Atau dengan PM2 (recommended untuk 24/7)
npm install -g pm2
npm run pm2
pm2 save
pm2 startup        # ikuti instruksi yang muncul
```

### 5. Scan QR Code
Saat pertama kali jalan, bot akan menampilkan QR Code di terminal.
Scan dari WhatsApp → **Linked Devices** → **Link a Device**.

Session disimpan di folder `./session` (jangan di-share!).

---

## 🛠 Perintah PM2 Berguna
```bash
pm2 logs wabot-store      # lihat log realtime
pm2 restart wabot-store   # restart bot
pm2 stop wabot-store      # stop bot
pm2 monit                 # monitor RAM/CPU
```

---

## 📂 Struktur File
```
.
├── index.js              # Main entry
├── config.js             # Konfigurasi (EDIT INI)
├── ecosystem.config.js   # PM2 config
├── lib/
│   ├── database.js       # JSON DB helpers
│   ├── utils.js          # Util (rupiah, invoice, dll)
│   ├── messages.js       # Template pesan
│   ├── handlerUser.js    # Handler command user
│   └── handlerOwner.js   # Handler command owner
├── data/                 # Database JSON (auto-generated)
│   ├── products.json
│   ├── orders.json
│   ├── users.json
│   ├── settings.json
│   └── reviews.json
├── session/              # WA session (jangan share!)
└── assets/               # Letakkan qris.jpg di sini
```

---

## ⚠️ Troubleshooting

**QR Code tidak muncul** → Pastikan terminal mendukung Unicode. Coba jalankan di Termux/CMD/PowerShell modern.

**Connection closed (401)** → Session corrupt. Hapus folder `./session` lalu start ulang & scan QR.

**`#` command tidak respon** → Pastikan nomor kamu sudah di `config.js > owners` dengan format `628xxx` (tanpa `+` atau `0`).

**Bot tidak balas di grup** → Pastikan bot di-tag atau pakai prefix `.` / `#`.

---

## 📞 Support

Owner: Fadhil Anugrah Riad
DANA: 085138745718
BCA: 0740194704

---

**Selamat berjualan! 🎉**
