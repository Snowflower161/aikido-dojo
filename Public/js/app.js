function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 1. Ana Sayfa: Duyuruları SQLite'tan çek
async function duyurulariYukle() {
  const alan = document.getElementById('duyuru-listesi');
  if (!alan) return;
  try {
    const res = await fetch('/api/duyurular');
    const duyurular = await res.json();
    alan.innerHTML = duyurular.map(d => `
      <div class="col-md-4">
        <div class="card h-100 p-3">
          <div class="card-body">
            <span class="badge badge-dojo mb-2">${escapeHtml(d.tarih)}</span>
            <h5 class="card-title fw-bold">${escapeHtml(d.baslik)}</h5>
            <p class="card-text text-muted">${escapeHtml(d.icerik)}</p>
          </div>
        </div>
      </div>
    `).join('');
  } catch {
    alan.innerHTML = '<p class="text-danger">Duyurular yüklenemedi.</p>';
  }
}

// 2. Teknikler Sayfası: Teknikleri çek ve filtrele
async function teknikleriYukle(seviye = 'Tümü') {
  const alan = document.getElementById('teknik-listesi');
  if (!alan) return;
  try {
    const res = await fetch(`/api/teknikler?seviye=${encodeURIComponent(seviye)}`);
    const teknikler = await res.json();
    alan.innerHTML = teknikler.map(t => `
      <div class="col-md-4">
        <div class="card h-100 p-3">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h5 class="card-title fw-bold mb-0">${escapeHtml(t.ad)}</h5>
              <span class="badge bg-dark">${escapeHtml(t.seviye)}</span>
            </div>
            <h6 class="text-danger mb-2">${escapeHtml(t.japonca)}</h6>
            <p class="card-text text-muted">${escapeHtml(t.aciklama)}</p>
          </div>
        </div>
      </div>
    `).join('');
  } catch {
    alan.innerHTML = '<p class="text-danger">Teknikler yüklenemedi.</p>';
  }
}

// 3. Dersler Sayfası: Deneme dersi formunu gönder
function kayitFormuBagla() {
  const form = document.getElementById('kayit-formu');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sonuc = document.getElementById('kayit-sonuc');
    const veri = {
      ad_soyad: document.getElementById('ad_soyad').value,
      email: document.getElementById('email').value,
      telefon: document.getElementById('telefon').value,
      seviye: document.getElementById('seviye').value
    };

    const res = await fetch('/api/kayit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(veri)
    });
    const data = await res.json();

    if (res.ok) {
      sonuc.innerHTML = `<div class="alert alert-success">${escapeHtml(data.mesaj)}</div>`;
      form.reset();
    } else {
      sonuc.innerHTML = `<div class="alert alert-danger">${escapeHtml(data.hata)}</div>`;
    }
  });
}

// 4. İletişim Sayfası: Mesaj gönder ve son mesajları listele
async function mesajlariYukle() {
  const alan = document.getElementById('mesaj-listesi');
  if (!alan) return;
  try {
    const res = await fetch('/api/mesajlar');
    const mesajlar = await res.json();
    if (mesajlar.length === 0) {
      alan.innerHTML = '<p class="text-muted">Henüz mesaj bırakılmamış.</p>';
      return;
    }
    alan.innerHTML = mesajlar.map(m => `
      <div class="list-group-item">
        <div class="d-flex justify-content-between">
          <strong>${escapeHtml(m.ad_soyad)}</strong>
          <small class="text-muted">${escapeHtml(m.olusturma_tarihi)}</small>
        </div>
        <p class="mb-0 mt-1">${escapeHtml(m.mesaj)}</p>
      </div>
    `).join('');
  } catch {
    alan.innerHTML = '<p class="text-danger">Mesajlar yüklenemedi.</p>';
  }
}

function iletisimFormuBagla() {
  const form = document.getElementById('iletisim-formu');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sonuc = document.getElementById('iletisim-sonuc');
    const veri = {
      ad_soyad: document.getElementById('msg_ad').value,
      email: document.getElementById('msg_email').value,
      mesaj: document.getElementById('msg_icerik').value
    };

    const res = await fetch('/api/mesaj', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(veri)
    });
    const data = await res.json();

    if (res.ok) {
      sonuc.innerHTML = `<div class="alert alert-success">${escapeHtml(data.mesaj)}</div>`;
      form.reset();
      mesajlariYukle();
    } else {
      sonuc.innerHTML = `<div class="alert alert-danger">${escapeHtml(data.hata)}</div>`;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  duyurulariYukle();
  teknikleriYukle();
  kayitFormuBagla();
  iletisimFormuBagla();
  mesajlariYukle();

  const filtre = document.getElementById('seviye-filtre');
  if (filtre) {
    filtre.addEventListener('change', (e) => teknikleriYukle(e.target.value));
  }
});