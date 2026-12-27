require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'Public')));

// Gmail gönderici ayarı
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// SQLite veritabanı bağlantısı
const db = new sqlite3.Database(path.join(__dirname, 'aikido.db'), (err) => {
  if (err) console.error('Veritabanı hatası:', err.message);
  else console.log('SQLite veritabanına bağlanıldı.');
});

// Tabloları oluştur ve başlangıç verilerini ekle
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS duyurular (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    baslik TEXT NOT NULL,
    tarih TEXT NOT NULL,
    icerik TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS teknikler (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    japonca TEXT NOT NULL,
    seviye TEXT NOT NULL,
    aciklama TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS kayitlar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad_soyad TEXT NOT NULL,
    email TEXT NOT NULL,
    telefon TEXT NOT NULL,
    seviye TEXT NOT NULL,
    olusturma_tarihi DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS mesajlar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad_soyad TEXT NOT NULL,
    email TEXT NOT NULL,
    mesaj TEXT NOT NULL,
    olusturma_tarihi DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Örnek duyurular
  db.get('SELECT COUNT(*) AS sayi FROM duyurular', (err, row) => {
    if (!err && row.sayi === 0) {
      const stmt = db.prepare('INSERT INTO duyurular (baslik, tarih, icerik) VALUES (?, ?, ?)');
      stmt.run('Kış Dönemi Kyu Sınavı', '18 Ocak 2027', '5. Kyu - 1. Kyu arası kuşak sınavları ana dojoda saat 14:00\'te yapılacaktır.');
      stmt.run('Yeni Başlayanlar İçin Temel Ukemi Semineri', '25 Ocak 2027', 'Güvenli düşüş teknikleri (Mae ve Ushiro Ukemi) üzerine 2 saatlik özel çalışma düzenlenecektir.');
      stmt.run('Silahlı Çalışma (Bokken & Jo) Başlıyor', '1 Şubat 2027', 'Her Cumartesi sabah 10:00\'da Aiki-Ken ve Aiki-Jo antrenmanları yapılacaktır.');
      stmt.finalize();
    }
  });

  // Örnek teknikler
  db.get('SELECT COUNT(*) AS sayi FROM teknikler', (err, row) => {
    if (!err && row.sayi === 0) {
      const stmt = db.prepare('INSERT INTO teknikler (ad, japonca, seviye, aciklama) VALUES (?, ?, ?, ?)');
      stmt.run('Ikkyo', '一教', 'Başlangıç', 'Dirsek ve bilek kontrolüne dayanan ilk temel kilitleme tekniğidir.');
      stmt.run('Shiho Nage', '四方投げ', 'Başlangıç', 'Dört yön atışı olarak bilinir; rakibin dengesini dairesel hareketle bozar.');
      stmt.run('Irimi Nage', '入身投げ', 'Orta', 'Rakibin merkezine doğrudan girerek yapılan akıcı fırlatma tekniğidir.');
      stmt.run('Kote Gaeshi', '小手返し', 'Orta', 'Bileği dışa doğru bükerek rakibin enerjisini yönlendiren atış tekniğidir.');
      stmt.run('Nikyo', '二教', 'Orta', 'Bilek eklemine içe doğru baskı uygulayan ikinci temel kilitleme tekniğidir.');
      stmt.run('Kaiten Nage', '回転投げ', 'İleri', 'Dönüş hareketiyle rakibi kendi momentumu üzerinden yere yönlendiren tekniktir.');
      stmt.finalize();
    }
  });
});

// --- API UÇ NOKTALARI ---

// Duyuruları getir
app.get('/api/duyurular', (req, res) => {
  db.all('SELECT * FROM duyurular ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ hata: 'Duyurular alınamadı.' });
    res.json(rows);
  });
});

// Teknikleri getir (isteğe bağlı seviye filtresi ile)
app.get('/api/teknikler', (req, res) => {
  const { seviye } = req.query;
  const sql = seviye && seviye !== 'Tümü'
    ? 'SELECT * FROM teknikler WHERE seviye = ?'
    : 'SELECT * FROM teknikler';
  const params = seviye && seviye !== 'Tümü' ? [seviye] : [];

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ hata: 'Teknikler alınamadı.' });
    res.json(rows);
  });
});

// Deneme dersi kaydı ekle + E-posta gönder
app.post('/api/kayit', (req, res) => {
  const { ad_soyad, email, telefon, seviye } = req.body;
  if (!ad_soyad || !email || !telefon || !seviye) {
    return res.status(400).json({ hata: 'Lütfen tüm alanları doldurun.' });
  }
  db.run(
    'INSERT INTO kayitlar (ad_soyad, email, telefon, seviye) VALUES (?, ?, ?, ?)',
    [ad_soyad.trim(), email.trim(), telefon.trim(), seviye],
    function (err) {
      if (err) return res.status(500).json({ hata: 'Kayıt sırasında hata oluştu.' });

      transporter.sendMail({
        from: `"Aikido Dojo" <${process.env.EMAIL_USER}>`,
        to: 'egemen.5aydemir@gmail.com',
        subject: `Yeni Deneme Dersi Kaydı: ${ad_soyad.trim()}`,
        text: `Yeni bir deneme dersi başvurusu alındı:\n\nAd Soyad: ${ad_soyad}\nE-posta: ${email}\nTelefon: ${telefon}\nSeviye: ${seviye}`
      }).catch((mailErr) => console.error('Kayıt e-postası gönderilemedi:', mailErr.message));

      res.status(201).json({ mesaj: 'Deneme dersi kaydınız başarıyla alındı!', id: this.lastID });
    }
  );
});

// İletişim mesajı ekle + E-posta gönder
app.post('/api/mesaj', (req, res) => {
  const { ad_soyad, email, mesaj } = req.body;
  if (!ad_soyad || !email || !mesaj) {
    return res.status(400).json({ hata: 'Lütfen tüm alanları doldurun.' });
  }
  db.run(
    'INSERT INTO mesajlar (ad_soyad, email, mesaj) VALUES (?, ?, ?)',
    [ad_soyad.trim(), email.trim(), mesaj.trim()],
    function (err) {
      if (err) return res.status(500).json({ hata: 'Mesaj kaydedilemedi.' });

      transporter.sendMail({
        from: `"Aikido Dojo" <${process.env.EMAIL_USER}>`,
        to: 'egemen.5aydemir@gmail.com',
        replyTo: email.trim(),
        subject: `Yeni İletişim Mesajı: ${ad_soyad.trim()}`,
        text: `Web sitesinden yeni bir mesaj geldi:\n\nGönderen: ${ad_soyad}\nE-posta: ${email}\n\nMesaj:\n${mesaj}`
      }).catch((mailErr) => console.error('İletişim e-postası gönderilemedi:', mailErr.message));

      res.status(201).json({ mesaj: 'Mesajınız başarıyla gönderildi!', id: this.lastID });
    }
  );
});

// Son iletişim mesajlarını listele (ziyaretçi defteri olarak)
app.get('/api/mesajlar', (req, res) => {
  db.all('SELECT ad_soyad, mesaj, olusturma_tarihi FROM mesajlar ORDER BY id DESC LIMIT 5', [], (err, rows) => {
    if (err) return res.status(500).json({ hata: 'Mesajlar alınamadı.' });
    res.json(rows);
  });
});

app.listen(PORT, () => {
  console.log(`Sunucu http://localhost:${PORT} adresinde çalışıyor.`);
});
