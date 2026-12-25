import * as O from './game.js';
import { HAZIR } from './kelimeler.js';
import { kodUret, kodGecerli, odayaBaglan } from './ag.js';

const $ = (s) => document.querySelector(s);
const ekran = $('#ekran');

// Her sekme ayrı bir oyuncu; sayfa yenilenince aynı oyuncu olarak döner.
const yeniKimlik = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
const ben = sessionStorage.kknBen || (sessionStorage.kknBen = yeniKimlik());

let ag = null;
let kod = '';
let oda = null; // yalnızca kurucuda: gerçek durum
let hal = null; // herkeste: ekranda gösterilen durum
let ad = localStorage.kknAd || '';
let bagli = false;
let kopukBeri = 0;
let bekleyen = null; // kurucu onaylayana kadar tekrar gönderilen istek
let sonSes = 0;
let sayac = null;
let cizim = '';
let uyeydim = false;

function el(etiket, ozellik = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuklar.flat().filter((c) => c != null && c !== false));
  return e;
}

const kurucuMu = () => oda !== null;

function kaydet() {
  if (kurucuMu()) sessionStorage.kknOda = JSON.stringify({ kod, oda });
  else sessionStorage.kknOda = JSON.stringify({ kod });
}

// ---- Ağ ----

function yayinla() {
  // Sürüm odayla birlikte saklanır: kurucu sayfayı yenilese de geri gitmez.
  oda.surum = (oda.surum || 0) + 1;
  hal = O.gorunum(oda);
  kaydet();
  ag?.gonder({ t: 'hal', hal });
  ciz();
}

function kurucuyaGelen(m) {
  if (!m || typeof m.id !== 'string' || m.id === ben) return;
  let oldu = false;
  if (m.t === 'katil') oldu = O.katil(oda, m.id, m.ad);
  else if (m.t === 'cevap') oldu = O.cevapVer(oda, m.id, m.tur, m.cevap);
  else if (m.t === 'oy') oldu = O.oyVer(oda, m.id, m.tur, m.sira);
  if (oldu) yayinla();
  else ag.gonder({ t: 'hal', hal });
}

function oyuncuyaGelen(m) {
  if (m?.t !== 'hal' || !m.hal) return;
  sonSes = Date.now();
  // Gecikmiş eski bir durum yeniyi ezmesin.
  if (hal && hal.kurucu === m.hal.kurucu && m.hal.surum < hal.surum) return;
  hal = m.hal;
  ciz();
}

function istek(m) {
  if (kurucuMu()) return kurucuyaGelenBenden(m);
  bekleyen = m;
  ag.gonder(m);
}

function kurucuyaGelenBenden(m) {
  if (m.t === 'cevap') O.cevapVer(oda, ben, m.tur, m.cevap);
  if (m.t === 'oy') O.oyVer(oda, ben, m.tur, m.sira);
  yayinla();
}

function onaylandi(m) {
  if (!hal) return false;
  if (m.t === 'katil') return hal.oyuncular.some((o) => o.id === ben);
  if (m.tur !== hal.tur) return true;
  if (m.t === 'cevap') return hal.asama !== 'yazma' || hal.yazanlar.includes(ben);
  return hal.asama !== 'oylama' || hal.oyVerenler.includes(ben);
}

function baglantiYazisi() {
  const uzun = !bagli && Date.now() - kopukBeri > 12000;
  $('#baglanti').hidden = bagli || Date.now() - kopukBeri < 3000;
  $('#baglanti').textContent = uzun
    ? 'Bağlanılamıyor. İnterneti kontrol et; Wi-Fi’den mobil veriye (ya da tersine) geçip dene.'
    : 'Bağlantı kuruluyor…';
}

function nabiz() {
  if (!ag) return;
  baglantiYazisi();
  if (kurucuMu()) {
    ag.gonder({ t: 'hal', hal });
    return;
  }
  if (bekleyen && !onaylandi(bekleyen)) ag.gonder(bekleyen);
  else bekleyen = null;
  // Kurucu yeni açıldıysa ya da bizi düşürmediyse yeniden tanıt.
  if (!hal) ag.gonder({ t: 'katil', id: ben, ad });
  ciz();
}

async function odayaGir(yeniKod, yeniOda) {
  kod = yeniKod;
  oda = yeniOda;
  hal = null;
  cizim = '';
  uyeydim = false;
  sonSes = Date.now();
  history.replaceState(null, '', adresOlustur(kod));
  bagli = false;
  kopukBeri = Date.now();
  ag = await odayaBaglan(kod, {
    kurucuMu: kurucuMu(),
    mesaj: kurucuMu() ? kurucuyaGelen : oyuncuyaGelen,
    durum(ok) {
      if (!ok && bagli) kopukBeri = Date.now();
      bagli = ok;
      if (ok) $('#baglanti').hidden = true;
      if (ok && !kurucuMu()) ag?.gonder({ t: 'katil', id: ben, ad });
      if (ok && kurucuMu()) ag?.gonder({ t: 'hal', hal });
    },
  });
  if (kurucuMu()) yayinla();
  else {
    bekleyen = { t: 'katil', id: ben, ad };
    kaydet();
    ciz();
  }
  clearInterval(sayac);
  sayac = setInterval(nabiz, 2000);
}

function adresOlustur(k) {
  const u = new URL(location.href);
  if (k) u.searchParams.set('oda', k);
  else u.searchParams.delete('oda');
  return u.pathname + u.search;
}

function ayril() {
  ag?.kapat();
  clearInterval(sayac);
  ag = oda = hal = bekleyen = null;
  kod = cizim = '';
  delete sessionStorage.kknOda;
  $('#baglanti').hidden = true;
  history.replaceState(null, '', adresOlustur(''));
  ciz();
}

// ---- Ekranlar ----

function ciz() {
  const sessiz = hal && !kurucuMu() && Date.now() - sonSes > 9000;
  // Yazarken gelen her nabızda ekranı baştan çizme: odak ve yazılan kaybolmasın.
  const imza = JSON.stringify([kod, hal && { ...hal, surum: 0 }, sessiz]);
  if (imza === cizim) return;
  cizim = imza;
  if (!kod) return ekran.replaceChildren(...girisEkrani());
  if (!hal) return ekran.replaceChildren(...baglaniyor());
  if (!hal.oyuncular.some((o) => o.id === ben)) {
    const dolu = hal.oyuncular.length >= O.SINIR.oyuncu;
    return ekran.replaceChildren(...baglaniyor(uyeydim ? 'Kurucu seni odadan çıkardı.' : dolu ? 'Oda dolu.' : 'Odaya alınıyorsun…'));
  }
  uyeydim = true;
  const parcalar = { lobi, yazma, okuma, oylama, sonuc }[hal.asama]();
  if (sessiz) parcalar.unshift(el('p', { class: 'uyari' }, 'Kurucudan ses yok. Kurucunun sayfayı açık tutması gerekiyor.'));
  ekran.replaceChildren(...parcalar.flat().filter(Boolean));
}

function girisEkrani() {
  const davet = (new URLSearchParams(location.search).get('oda') || '').toUpperCase();
  const adKutu = el('input', { id: 'ad', maxlength: O.SINIR.ad, placeholder: 'Adın', value: ad, autocomplete: 'nickname' });
  const kodKutu = el('input', { id: 'kod', maxlength: 6, placeholder: 'Oda kodu', value: davet, autocapitalize: 'characters', autocomplete: 'off' });
  const hata = el('p', { class: 'uyari', role: 'alert' });

  const adAl = () => {
    ad = O.temizle(adKutu.value, O.SINIR.ad);
    if (!ad) {
      hata.textContent = 'Önce adını yaz.';
      adKutu.focus();
      return false;
    }
    localStorage.kknAd = ad;
    return true;
  };
  const kur = () => {
    if (!adAl()) return;
    hata.textContent = 'Oda kuruluyor…';
    odayaGir(kodUret(), O.odaKur(ben, ad));
  };
  const gir = () => {
    if (!adAl()) return;
    const k = kodKutu.value.trim().toUpperCase();
    if (!kodGecerli(k)) {
      hata.textContent = 'Oda kodu 6 karakter. Arkadaşından tekrar iste.';
      return;
    }
    odayaGir(k, null);
  };

  return [
    el('p', { class: 'anlatim' }, 'Herkes gizlice “kim, kimle, nerede…” yazar. Cevaplar karışır, ortaya saçma sapan hikâyeler çıkar.'),
    el('form', { class: 'kart', onsubmit: (e) => { e.preventDefault(); davet ? gir() : kur(); } },
      adKutu,
      davet
        ? [kodKutu, el('button', { class: 'ana' }, 'Odaya katıl'), el('button', { type: 'button', onclick: kur }, 'Yeni oda kur')]
        : [el('button', { class: 'ana' }, 'Oda kur'), el('div', { class: 'ayrac' }, 'ya da'), kodKutu, el('button', { type: 'button', onclick: gir }, 'Koda katıl')],
      hata,
    ),
  ];
}

function baglaniyor(yazi) {
  const gec = !hal && Date.now() - sonSes > 9000;
  return [
    el('div', { class: 'kart' },
      el('p', {}, yazi || (gec ? `${kod} kodlu odadan ses yok. Kodu kontrol et; kurucunun sayfası açık olmalı.` : 'Odaya bağlanılıyor…')),
      el('button', { onclick: ayril }, 'Vazgeç'),
    ),
  ];
}

const adi = (id) => hal.oyuncular.find((o) => o.id === id)?.ad ?? 'Ayrılan';

function oyuncuListesi(isaret) {
  return el('ul', { class: 'oyuncular' },
    hal.oyuncular.map((o) =>
      el('li', { class: isaret?.(o) ? 'tamam' : null },
        el('span', {}, o.ad + (o.id === ben ? ' (sen)' : '')),
        o.puan ? el('b', {}, `${o.puan} puan`) : null,
        kurucuMu() && o.id !== ben
          ? el('button', { class: 'kucuk', 'aria-label': `${o.ad} adlı oyuncuyu çıkar`, onclick: () => { O.cikar(oda, o.id); yayinla(); } }, '✕')
          : null,
      )),
  );
}

function lobi() {
  const baglanti = location.origin + adresOlustur(kod);
  const kopyala = el('button', {
    onclick: async () => {
      if (navigator.share) return navigator.share({ title: 'Kim Kimle Nerede', url: baglanti }).catch(() => {});
      await navigator.clipboard.writeText(baglanti);
      kopyala.textContent = 'Kopyalandı ✓';
    },
  }, 'Davet bağlantısını paylaş');
  const ek = el('input', { type: 'checkbox', id: 'ek', checked: oda?.ek, onchange: () => { oda.ek = ek.checked; kaydet(); } });
  return [
    el('div', { class: 'kart orta' }, el('small', {}, 'Oda kodu'), el('div', { class: 'kod' }, kod), kopyala),
    el('div', { class: 'kart' },
      el('h2', {}, `Oyuncular (${hal.oyuncular.length})`),
      oyuncuListesi(),
      kurucuMu()
        ? [
            el('label', { class: 'secim' }, ek, ' “Kim görmüş, ne demiş?” de sorulsun'),
            el('button', { class: 'ana', disabled: hal.oyuncular.length < 2, onclick: () => { if (O.baslat(oda, ek.checked)) yayinla(); } },
              hal.oyuncular.length < 2 ? 'En az 2 kişi lazım' : 'Oyunu başlat'),
          ]
        : el('p', {}, 'Kurucunun başlatması bekleniyor…'),
      el('button', { onclick: ayril }, 'Odadan çık'),
    ),
  ];
}

function bekleme() {
  const yazan = hal.yazanlar.length;
  return el('div', { class: 'kart' },
    el('h2', {}, `Yazanlar ${yazan}/${hal.oyuncular.length}`),
    oyuncuListesi((o) => hal.yazanlar.includes(o.id)),
    kurucuMu() && yazan >= 2
      ? el('button', { onclick: () => { if (O.yazmayiBitir(oda)) yayinla(); } }, 'Beklemeden devam et')
      : null,
  );
}

function yazma() {
  if (hal.yazanlar.includes(ben)) return [el('p', { class: 'anlatim' }, 'Cevapların gitti. Diğerleri yazıyor…'), bekleme()];
  // Başkası yazıp ekran yenilenirken kendi yazdıkların korunur.
  const taslakAnahtari = `kknTaslak:${kod}:${hal.tur}`;
  const taslak = JSON.parse(sessionStorage.getItem(taslakAnahtari) || '{}');
  const sakla = () => sessionStorage.setItem(taslakAnahtari, JSON.stringify(taslak));
  const odakta = document.activeElement?.name;
  const alanlar = O.sorular(hal.ek).map((s) => {
    const kutu = el('input', {
      name: s.id, maxlength: O.SINIR.cevap, required: true, placeholder: 'örn. ' + s.ornek, value: taslak[s.id] || '', autocomplete: 'off',
      oninput: () => { taslak[s.id] = kutu.value; sakla(); },
    });
    const zar = el('button', {
      type: 'button', class: 'kucuk', 'aria-label': `${s.soru} için rastgele doldur`,
      onclick: () => {
        const liste = HAZIR[s.id].filter((x) => x !== kutu.value);
        kutu.value = taslak[s.id] = liste[Math.floor(Math.random() * liste.length)];
        sakla();
      },
    }, '🎲');
    return el('label', {}, el('span', {}, s.soru), el('div', { class: 'satir' }, kutu, zar));
  });
  const form = el('form', {
    class: 'kart',
    onsubmit: (e) => {
      e.preventDefault();
      const cevap = Object.fromEntries(new FormData(form));
      if (O.sorular(hal.ek).every((s) => O.temizle(cevap[s.id], O.SINIR.cevap))) istek({ t: 'cevap', id: ben, tur: hal.tur, cevap });
    },
  }, el('h2', {}, `${hal.tur}. tur — kimse görmeden yaz`), alanlar, el('button', { class: 'ana' }, 'Gönder'));
  if (odakta) queueMicrotask(() => form.elements[odakta]?.focus());
  return [form, el('p', { class: 'anlatim' }, `Yazanlar ${hal.yazanlar.length}/${hal.oyuncular.length}`),
    kurucuMu() && hal.yazanlar.length >= 2
      ? el('button', { onclick: () => { if (O.yazmayiBitir(oda)) yayinla(); } }, 'Beklemeden devam et')
      : null];
}

function cumle(c, yazanGoster = false) {
  return el('p', { class: 'cumle' },
    c.map((p, i) =>
      el('span', { class: `parca p-${p.id}`, style: `--sira:${i}`, title: yazanGoster ? adi(p.yazan) : null },
        p.on ? el('em', {}, p.on + ' ') : null,
        i === 0 ? p.metin.charAt(0).toLocaleUpperCase('tr') + p.metin.slice(1) : p.metin,
        yazanGoster ? el('small', {}, adi(p.yazan)) : null,
        ' ')),
  );
}

function okuma() {
  const n = hal.cumleler.length;
  const son = n === hal.toplam;
  return [
    el('h2', {}, `Hikâye ${n}/${hal.toplam}`),
    el('div', { class: 'kart hikaye' }, cumle(hal.cumleler[n - 1])),
    kurucuMu()
      ? el('button', { class: 'ana', onclick: () => { O.sonraki(oda); yayinla(); } }, son ? 'Oylamaya geç' : 'Sıradaki hikâye')
      : el('p', { class: 'anlatim' }, 'Kurucu sıradakine geçecek.'),
  ];
}

function oylama() {
  const oyladim = hal.oyVerenler.includes(ben);
  return [
    el('h2', {}, oyladim ? `Oylar ${hal.oyVerenler.length}/${hal.oyuncular.length}` : 'En komiği hangisi?'),
    hal.cumleler.map((c, i) =>
      el('button', { class: 'kart secenek', disabled: oyladim, onclick: () => istek({ t: 'oy', id: ben, tur: hal.tur, sira: i }) }, cumle(c))),
    kurucuMu() ? el('button', { onclick: () => { O.oylamayiBitir(oda); yayinla(); } }, 'Oylamayı bitir') : null,
  ];
}

function sonuc() {
  const sirali = hal.cumleler.map((c, i) => ({ c, oy: hal.sayilar[i] })).sort((a, b) => b.oy - a.oy);
  return [
    el('h2', {}, 'Turun hikâyeleri'),
    sirali.map(({ c, oy }) =>
      el('div', { class: 'kart' + (oy > 0 && oy === sirali[0].oy ? ' kazanan' : '') },
        cumle(c, true), el('small', {}, `${oy} oy`),
        el('button', { class: 'kucuk', onclick: (e) => { navigator.clipboard.writeText(O.duzYazi(c)); e.target.textContent = '✓'; } }, 'Kopyala'))),
    el('div', { class: 'kart' },
      el('h2', {}, 'Puan durumu'),
      oyuncuListesi(),
      kurucuMu()
        ? el('button', { class: 'ana', onclick: () => { if (O.baslat(oda, oda.ek)) yayinla(); } }, 'Yeni tur')
        : el('p', {}, 'Yeni turu kurucu başlatacak.'),
      el('button', { onclick: ayril }, 'Odadan çık')),
  ];
}

// ---- Açılış ----

// Paylaşmak için başka uygulamaya geçip dönünce bağlantıyı baştan kur.
let gizlendi = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) gizlendi = Date.now();
  else if (ag && gizlendi && Date.now() - gizlendi > 3000) ag.yenile();
});
window.addEventListener('online', () => ag?.yenile());

const kayit = JSON.parse(sessionStorage.kknOda || 'null');
const istenen = (new URLSearchParams(location.search).get('oda') || '').toUpperCase();
if (kayit && kayit.kod === istenen) odayaGir(kayit.kod, kayit.oda ?? null);
else ciz();
