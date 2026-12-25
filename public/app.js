import * as O from './game.js';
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
  e.append(...cocuklar.flat(Infinity).filter((c) => c != null && c !== false));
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
  else if (m.t === 'cevap') oldu = O.cevapVer(oda, m.id, m.tur, m.adim, m.metin);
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
  if (m.t === 'cevap') O.cevapVer(oda, ben, m.tur, m.adim, m.metin);
  if (m.t === 'oy') O.oyVer(oda, ben, m.tur, m.sira);
  yayinla();
}

function onaylandi(m) {
  if (!hal) return false;
  if (m.t === 'katil') return hal.oyuncular.some((o) => o.id === ben);
  if (m.tur !== hal.tur) return true;
  if (m.t === 'cevap') return hal.asama !== 'yazma' || hal.adim !== m.adim || hal.yazanlar.includes(ben);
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
  sayac = setInterval(nabiz, 1500);
  // İlk katılım hızlı olsun: odadan yanıt gelene kadar sık sık tanıt.
  const hizli = setInterval(() => {
    if (!ag || kurucuMu() || hal?.oyuncular.some((o) => o.id === ben)) return clearInterval(hizli);
    ag.gonder({ t: 'katil', id: ben, ad });
  }, 400);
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
  // Başkası yazınca ekranı yeniden kurma: telefonda klavye kapanmasın.
  if (hal?.asama === 'yazma' && !hal.yazanlar.includes(ben) && !sessiz && $('#cevap')?.dataset.adim === adimAnahtari()) {
    $('#sayac').textContent = sayacYazisi();
    return;
  }
  if (!kod) return ekran.replaceChildren(...girisEkrani());
  if (!hal) return ekran.replaceChildren(...baglaniyor());
  if (!hal.oyuncular.some((o) => o.id === ben)) {
    const dolu = hal.oyuncular.length >= O.SINIR.oyuncu;
    return ekran.replaceChildren(...baglaniyor(uyeydim ? 'Kurucu seni odadan çıkardı.' : dolu ? 'Oda dolu.' : 'Odaya alınıyorsun…'));
  }
  uyeydim = true;
  const parcalar = { lobi, yazma, okuma, oylama, sonuc }[hal.asama]();
  if (sessiz) parcalar.unshift(el('p', { class: 'uyari' }, 'Kurucudan ses yok. Kurucunun sayfayı açık tutması gerekiyor.'));
  ekran.replaceChildren(...parcalar.flat(Infinity).filter(Boolean));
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
    el('p', { class: 'anlatim' }, 'Herkes gizlice tek tek yazar: kim, kimle, nerede… Cevaplar karışır, ortaya bambaşka hikâyeler çıkar. 🤣'),
    el('form', { class: 'kart', onsubmit: (e) => { e.preventDefault(); davet ? gir() : kur(); } },
      adKutu,
      davet
        ? [kodKutu, el('button', { class: 'ana' }, 'Odaya katıl'), el('button', { type: 'button', onclick: kur }, 'Yeni oda kur')]
        : [el('button', { class: 'ana' }, 'Oda kur'), el('div', { class: 'ayrac' }, 'ya da'), kodKutu, el('button', { type: 'button', class: 'mavi', onclick: gir }, 'Koda katıl')],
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
        o.puan ? el('b', {}, `${o.puan}★`) : null,
        kurucuMu() && o.id !== ben
          ? el('button', { class: 'cikar', 'aria-label': `${o.ad} adlı oyuncuyu çıkar`, onclick: () => { O.cikar(oda, o.id); yayinla(); } }, '✕')
          : null,
      )),
  );
}

const modBilgisi = (id) => O.MODLAR.find((m) => m.id === id) ?? O.MODLAR[0];

function modSecici() {
  const dugmeler = O.MODLAR.map((m) =>
    el('button', {
      type: 'button', class: 'mod', 'aria-pressed': String(oda.mod === m.id),
      onclick: () => { oda.mod = m.id; yayinla(); },
    }, el('span', {}, m.emoji), el('b', {}, m.ad)));
  const ek = el('input', { type: 'checkbox', id: 'ek', checked: oda.ek, onchange: () => { oda.ek = ek.checked; kaydet(); } });
  return [
    el('div', { class: 'modlar' }, dugmeler),
    el('p', { class: 'soluk' }, modBilgisi(oda.mod).aciklama),
    el('label', { class: 'secim' }, ek, ' “Kim görmüş, ne demiş?” de olsun'),
  ];
}

function baslatDugmesi(yazi) {
  return el('button', {
    class: 'ana', disabled: hal.oyuncular.length < 2,
    onclick: () => { if (O.baslat(oda, { mod: oda.mod, ek: oda.ek })) yayinla(); },
  }, hal.oyuncular.length < 2 ? 'Arkadaşını bekliyoruz…' : yazi);
}

function lobi() {
  const baglanti = location.origin + adresOlustur(kod);
  const kopyala = el('button', {
    class: 'mavi',
    onclick: async () => {
      if (navigator.share) return navigator.share({ title: 'Kim Kimle Nerede', url: baglanti }).catch(() => {});
      await navigator.clipboard.writeText(baglanti);
      kopyala.textContent = 'Kopyalandı ✓';
    },
  }, '📨 Arkadaşlarını çağır');
  const m = modBilgisi(hal.mod);
  return [
    el('div', { class: 'kart orta' }, el('small', {}, 'Oda kodu'), el('div', { class: 'kod' }, kod), kopyala),
    el('div', { class: 'kart' },
      el('h2', {}, `Oyuncular · ${hal.oyuncular.length}`),
      oyuncuListesi(),
    ),
    el('div', { class: 'kart' },
      el('h2', {}, 'Mod'),
      kurucuMu()
        ? [modSecici(), baslatDugmesi('Başlat 🚀')]
        : [el('p', { class: 'orta' }, `${m.emoji} ${m.ad}: ${m.aciklama}`), el('p', { class: 'soluk' }, 'Kurucunun başlatması bekleniyor…')],
    ),
    el('button', { class: 'sade', onclick: ayril }, 'Odadan çık'),
  ];
}

// ---- Yazma: her adımda tek soru ----

const adimAnahtari = () => `${kod}:${hal.tur}:${hal.adim}`;
const sayacYazisi = () => `${hal.yazanlar.length}/${hal.oyuncular.length} kişi yazdı`;

/** Yıldırım modunda bu sorunun ne zaman görüldüğü (yenilemede korunur). */
function baslangic() {
  const k = 'kknSure:' + adimAnahtari();
  return Number(sessionStorage.getItem(k)) || (sessionStorage.setItem(k, Date.now()), Date.now());
}

function gonderCevap(metin) {
  istek({ t: 'cevap', id: ben, tur: hal.tur, adim: hal.adim, metin });
}

/** Saniyede birkaç kez: yıldırım modunda sayacı ilerletir, süre bitince geçer. */
function saat() {
  if (hal?.asama !== 'yazma' || hal.mod !== 'yildirim' || !hal.oyuncular.some((o) => o.id === ben)) return;
  const gecen = (Date.now() - baslangic()) / 1000;
  const kalan = Math.max(0, Math.ceil(O.YILDIRIM_SN - gecen));
  const gosterge = $('#sure');
  if (gosterge) gosterge.textContent = `⏱ ${kalan}`;
  const kutu = $('#cevap');
  if (kalan === 0 && kutu && O.temizle(kutu.value, O.SINIR.cevap) && !hal.yazanlar.includes(ben)) {
    gonderCevap(kutu.value);
  }
  // Telefonlar arasındaki gecikme için kurucu birkaç saniye fazladan bekler.
  if (kurucuMu() && gecen > O.YILDIRIM_SN + 2.5 && O.adimiGec(oda)) yayinla();
}

function yazma() {
  const liste = O.sorular(hal.ek);
  const s = liste[hal.adim];
  const yazdim = hal.yazanlar.includes(ben);
  if (hal.mod === 'yildirim') baslangic();
  const ust = el('div', { class: 'ust' },
    el('div', { class: 'noktalar', 'aria-label': `Soru ${hal.adim + 1}/${liste.length}` },
      liste.map((_, i) => el('i', { class: i < hal.adim ? 'bitti' : i === hal.adim ? 'simdi' : null }))),
    hal.harf ? el('span', { class: 'rozet' }, `Harf: ${hal.harf}`) : null,
    hal.mod === 'yildirim' ? el('span', { class: 'rozet', id: 'sure' }, `⏱ ${O.YILDIRIM_SN}`) : null,
  );

  let govde;
  if (yazdim) {
    govde = el('div', { class: 'bekle' }, el('p', {}, '✅ Gitti! Diğerleri yazıyor…'), oyuncuListesi((o) => hal.yazanlar.includes(o.id)));
  } else if (hal.mod === 'sans') {
    govde = el('div', { class: 'secenekler' }, kartlar(s).map((k) => el('button', { onclick: () => gonderCevap(k) }, O.ekle(s.id, k))));
  } else {
    govde = yazmaFormu(s);
  }

  return [
    ust,
    el('div', { class: 'soru', style: `--renk:${s.renk}` },
      el('div', { class: 'emoji' }, s.emoji),
      el('h2', {}, s.soru),
      el('p', {}, s.ipucu),
      govde),
    el('p', { class: 'soluk', id: 'sayac' }, sayacYazisi()),
    kurucuMu() && yazdim
      ? el('button', { class: 'sade', onclick: () => { if (O.adimiGec(oda)) yayinla(); } }, 'Bekleme, devam et')
      : null,
  ];
}

/** Kart modunda bu soruya çekilen üç kart (ekran yenilense de aynı kalır). */
function kartlar(s) {
  const k = 'kknKart:' + adimAnahtari();
  const eski = sessionStorage.getItem(k);
  if (eski) return JSON.parse(eski);
  const uc = new Set();
  while (uc.size < 3) uc.add(O.rastgeleCevap(s.id));
  sessionStorage.setItem(k, JSON.stringify([...uc]));
  return [...uc];
}

function yazmaFormu(s) {
  const k = 'kknTaslak:' + adimAnahtari();
  const onizleme = el('p', { class: 'onizleme' });
  const hata = el('p', { class: 'hata', role: 'alert' });
  const kutu = el('input', {
    id: 'cevap', 'data-adim': adimAnahtari(), maxlength: O.SINIR.cevap, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'send',
    placeholder: hal.harf ? `${hal.harf} ile başlayan…` : 'örn. ' + s.ornek,
    value: sessionStorage.getItem(k) || '',
    'aria-label': s.soru,
    oninput: () => yaz(kutu.value),
  });
  function yaz(deger) {
    kutu.value = deger;
    sessionStorage.setItem(k, deger);
    hata.textContent = '';
    const temiz = O.temizle(deger, O.SINIR.cevap);
    const ekli = temiz && O.ekle(s.id, temiz);
    onizleme.textContent = ekli && ekli !== temiz ? `Hikâyede: “${ekli}”` : '';
  }
  yaz(kutu.value);
  const zar = el('button', {
    type: 'button', class: 'zar', 'aria-label': 'Rastgele doldur',
    onclick: () => yaz(O.rastgeleCevap(s.id, hal.harf)),
  }, '🎲');
  const form = el('form', {
    onsubmit: (e) => {
      e.preventDefault();
      const temiz = O.temizle(kutu.value, O.SINIR.cevap);
      if (!temiz) return;
      if (!O.harfUyar(temiz, hal.harf)) {
        hata.textContent = `${hal.harf} harfiyle başlamalı!`;
        return;
      }
      gonderCevap(temiz);
    },
  }, el('div', { class: 'satir' }, kutu, hal.harf ? null : zar), onizleme, hata, el('button', { class: 'ana' }, 'Gönder'));
  // Aynı soruda ekran yenilenirse ya da yeni soru gelirse imleç kutuda olsun.
  queueMicrotask(() => kutu.focus({ preventScroll: true }));
  return form;
}

// ---- Hikâyeler ----

function cumle(c, yazanGoster = false) {
  const liste = O.sorular(true);
  return el('p', { class: 'cumle' },
    c.map((p, i) => {
      const metin = i === 0 ? p.metin.charAt(0).toLocaleUpperCase('tr') + p.metin.slice(1) : p.metin;
      return el('span', { class: 'parca', style: `--renk:${liste.find((s) => s.id === p.id).renk}`, title: yazanGoster ? adi(p.yazan) : null },
        p.on ? `${p.on} ` : null, metin);
    }).flatMap((x) => [x, ' ']),
  );
}

/** Açılan hikâye: her parça, hangi sorunun cevabı olduğuyla tek tek belirir. */
function sahne(c) {
  const liste = O.sorular(true);
  return el('ol', { class: 'sahne' },
    c.map((p, i) => {
      const s = liste.find((x) => x.id === p.id);
      return el('li', { style: `--renk:${s.renk};--sira:${i}` }, el('small', {}, `${s.emoji} ${s.soru}`), el('span', {}, p.metin));
    }),
  );
}

function okuma() {
  const n = hal.cumleler.length;
  const son = n === hal.toplam;
  return [
    el('h2', {}, `Hikâye ${n}/${hal.toplam}`),
    sahne(hal.cumleler[n - 1]),
    kurucuMu()
      ? el('button', { class: 'ana', onclick: () => { O.sonraki(oda); yayinla(); } }, son ? 'Oylamaya geç 🗳️' : 'Sıradaki hikâye ➡️')
      : el('p', { class: 'soluk' }, 'Kurucu sıradakine geçecek.'),
  ];
}

function oylama() {
  const oyladim = hal.oyVerenler.includes(ben);
  return [
    el('h2', {}, oyladim ? `Oylar ${hal.oyVerenler.length}/${hal.oyuncular.length}` : 'En komiği hangisi?'),
    hal.cumleler.map((c, i) =>
      el('button', { class: 'kart secenek', disabled: oyladim, onclick: () => istek({ t: 'oy', id: ben, tur: hal.tur, sira: i }) }, cumle(c))),
    kurucuMu() ? el('button', { class: 'sade', onclick: () => { O.oylamayiBitir(oda); yayinla(); } }, 'Oylamayı bitir') : null,
  ];
}

function sonuc() {
  const sirali = hal.cumleler.map((c, i) => ({ c, oy: hal.sayilar[i] })).sort((a, b) => b.oy - a.oy);
  return [
    el('h2', {}, 'Turun hikâyeleri'),
    sirali.map(({ c, oy }) =>
      el('div', { class: 'kart' + (oy > 0 && oy === sirali[0].oy ? ' kazanan' : '') },
        cumle(c, true),
        el('div', { class: 'alt' },
          el('b', {}, `${oy} oy`),
          el('button', { class: 'cikar', onclick: (e) => { navigator.clipboard.writeText(O.duzYazi(c)); e.target.textContent = 'Kopyalandı ✓'; } }, 'Kopyala')))),
    el('div', { class: 'kart' }, el('h2', {}, 'Puan durumu'), oyuncuListesi()),
    el('div', { class: 'kart' },
      kurucuMu()
        ? [modSecici(), baslatDugmesi('Yeni tur 🔁')]
        : el('p', { class: 'soluk' }, 'Yeni turu kurucu başlatacak.')),
    el('button', { class: 'sade', onclick: ayril }, 'Odadan çık'),
  ];
}

// ---- Açılış ----

setInterval(saat, 300);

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
