// Oyunun saf mantığı: hem tarayıcıda hem testlerde çalışır.
import { HAZIR } from './kelimeler.js';

export const SORULAR = [
  { id: 'kim', soru: 'Kim?', ipucu: 'Bir kişi, hayvan, meslek…', ornek: 'muhtar', emoji: '🧑', renk: '#ffd23f' },
  { id: 'kimle', soru: 'Kimle?', ipucu: '“ile” ekini biz koyarız', ornek: 'kaynana', emoji: '🤝', renk: '#5ee6c8' },
  { id: 'nerede', soru: 'Nerede?', ipucu: 'Yeri yaz, “-de / -da” ekini biz koyarız', ornek: 'hamam', emoji: '📍', renk: '#ff9f68' },
  { id: 'nezaman', soru: 'Ne zaman?', ipucu: 'Zamanı tam yaz', ornek: 'gece üçte', emoji: '⏰', renk: '#a8e063' },
  { id: 'nasil', soru: 'Nasıl?', ipucu: 'Ne halde, ne şekilde?', ornek: 'ağlaya ağlaya', emoji: '🎭', renk: '#c9a0ff' },
  { id: 'neyapmis', soru: 'Ne yapmış?', ipucu: '“-mış” ile bitir', ornek: 'halay çekmiş', emoji: '💥', renk: '#ff6f9c' },
];

export const EK_SORULAR = [
  { id: 'kimgormus', soru: 'Kim görmüş?', ipucu: 'Bir tanık', ornek: 'bakkal amca', emoji: '👀', renk: '#7cc6ff', on: 'Bunu gören:' },
  { id: 'nedemis', soru: 'Gören ne demiş?', ipucu: 'Ağzından çıkan söz', ornek: 'Bu iş burada bitmez!', emoji: '🗣️', renk: '#ffb3de', on: 'Demiş ki:' },
];

export const MODLAR = [
  { id: 'klasik', ad: 'Klasik', emoji: '📜', aciklama: 'Kelime kelime, acele yok.' },
  { id: 'yildirim', ad: 'Yıldırım', emoji: '⚡', aciklama: 'Her soruya 15 saniye. Yetişmezsen rastgele yazılır.' },
  { id: 'harf', ad: 'Tek harf', emoji: '🔤', aciklama: 'Her cevap o turun harfiyle başlamalı.' },
  { id: 'sans', ad: 'Kart çek', emoji: '🃏', aciklama: 'Yazmak yok: üç karttan birini seç.' },
];

export const HARFLER = 'ABDEHKMPSTY';
export const YILDIRIM_SN = 15;
export const SINIR = { oyuncu: 12, ad: 16, cevap: 60 };

export const sorular = (ek) => (ek ? [...SORULAR, ...EK_SORULAR] : SORULAR);

export function temizle(metin, sinir) {
  return String(metin ?? '').replace(/\s+/g, ' ').trim().slice(0, sinir).trim();
}

// ---- Türkçe ekler ----

const UNLU = 'aeıioöuüâîû';
// “-da/-de” ile bittiği halde eki henüz almamış yaygın sözcükler.
const EKSIZ_DE = new Set(['oda', 'ada', 'cadde', 'pide', 'pasta', 'posta', 'moda', 'tente', 'orta', 'köfte', 'hafta', 'sevda', 'soda', 'manda']);
// “-la/-le” ile bittiği halde “ile” eki almamış yaygın sözcükler.
const EKSIZ_LE = new Set(['kola', 'leyla', 'ela', 'hala', 'bela', 'tarla', 'yayla', 'kale', 'lale', 'şule', 'hale', 'köle', 'pala', 'kepçe', 'fasulye', 'sinyale']);

function sonUnlu(sozcuk) {
  for (let i = sozcuk.length - 1; i >= 0; i--) if (UNLU.includes(sozcuk[i])) return sozcuk[i];
  return 'e';
}
const kalin = (sozcuk) => 'aıouâû'.includes(sonUnlu(sozcuk));
const ozelAd = (metin) => metin[0] !== metin[0].toLocaleLowerCase('tr');

/** “Kimle” ve “Nerede” cevaplarına, yazılmamışsa ekini koyar. */
export function ekle(soruId, metin) {
  if (soruId !== 'kimle' && soruId !== 'nerede') return metin;
  if (!/\p{L}$/u.test(metin)) return metin;
  const kucuk = metin.toLocaleLowerCase('tr');
  const sozcukler = kucuk.split(' ');
  const son = sozcukler.at(-1);
  const kesme = ozelAd(metin) && sozcukler.length === 1 ? '’' : '';
  const a = kalin(son) ? 'a' : 'e';
  if (soruId === 'kimle') {
    if (son === 'ile' || (/l[ae]$/.test(son) && son.length > 3 && !EKSIZ_LE.has(son))) return metin;
    return `${metin}${kesme}${UNLU.includes(son.at(-1)) ? 'y' : ''}l${a}`;
  }
  if (/[dt][ae]$/.test(son) && !EKSIZ_DE.has(son)) return metin;
  // “düğün salonu”, “otobüs durağı” gibi tamlamalar araya “n” alır.
  const tamlama = sozcukler.length > 1 && 'ıiuü'.includes(son.at(-1));
  const d = !tamlama && 'fstkçşhp'.includes(son.at(-1)) ? 't' : 'd';
  return `${metin}${kesme}${tamlama ? 'n' : ''}${d}${a}`;
}

export function harfUyar(metin, harf) {
  if (!harf) return true;
  return metin.match(/\p{L}/u)?.[0].toLocaleUpperCase('tr') === harf;
}

/** Hazır listeden bir cevap; mümkünse harfe uyan. */
export function rastgeleCevap(soruId, harf = '', rastgele = Math.random) {
  const uyan = HAZIR[soruId].filter((x) => harfUyar(x, harf));
  const liste = uyan.length ? uyan : HAZIR[soruId];
  return liste[Math.floor(rastgele() * liste.length)];
}

export function karistir(dizi, rastgele = Math.random) {
  const a = [...dizi];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Cevapları cümlelere dağıtır. Her cevap tam bir kez kullanılır ve bir cümledeki
 * parçalar mümkün olduğunca farklı oyunculardan gelir.
 * cevaplar: [{ kim: '...', kimle: '...' }, ...] (oyuncu başına bir nesne)
 */
export function cumleKur(cevaplar, liste, rastgele = Math.random) {
  const n = cevaplar.length;
  if (n === 0) return [];
  const sira = karistir([...Array(n).keys()], rastgele);
  let kaymalar = [];
  while (kaymalar.length < liste.length) {
    kaymalar.push(...karistir([...Array(n).keys()], rastgele));
  }
  return sira.map((_, i) =>
    liste.map((s, c) => {
      const yazan = sira[(i + kaymalar[c]) % n];
      return { id: s.id, metin: ekle(s.id, cevaplar[yazan][s.id]), on: s.on ?? '', yazan };
    }),
  );
}

export function duzYazi(cumle) {
  const metin = cumle.map((p) => (p.on ? `${p.on} ${p.metin}` : p.metin)).join(' ');
  return metin.charAt(0).toLocaleUpperCase('tr') + metin.slice(1);
}

// ---- Oda durumu (yalnızca kurucunun tarayıcısında değişir) ----

export function odaKur(kurucu, ad) {
  return {
    asama: 'lobi', // lobi | yazma | okuma | oylama | sonuc
    tur: 0,
    adim: 0, // yazmada kaçıncı soru
    mod: 'klasik',
    ek: false,
    harf: '',
    kurucu,
    oyuncular: [{ id: kurucu, ad: temizle(ad, SINIR.ad) || 'Kurucu', puan: 0 }],
    cevaplar: {},
    cumleler: [],
    acik: 0,
    oylar: {},
  };
}

export const soruSimdi = (oda) => sorular(oda.ek)[oda.adim];
export const yazdiMi = (oda, id) => Boolean(oda.cevaplar[id]?.[soruSimdi(oda).id]);

export function katil(oda, id, ad) {
  const isim = temizle(ad, SINIR.ad);
  if (!isim || typeof id !== 'string' || !id) return false;
  const var_ = oda.oyuncular.find((o) => o.id === id);
  if (var_) {
    var_.ad = isim;
    return true;
  }
  if (oda.oyuncular.length >= SINIR.oyuncu) return false;
  oda.oyuncular.push({ id, ad: isim, puan: 0 });
  return true;
}

export function cikar(oda, id, rastgele = Math.random) {
  if (id === oda.kurucu) return false;
  oda.oyuncular = oda.oyuncular.filter((o) => o.id !== id);
  delete oda.cevaplar[id];
  delete oda.oylar[id];
  if (oda.asama === 'yazma') herkesYazdiysaGec(oda, rastgele);
  return true;
}

export function baslat(oda, { mod = 'klasik', ek = false } = {}, rastgele = Math.random) {
  if (!['lobi', 'sonuc'].includes(oda.asama) || oda.oyuncular.length < 2) return false;
  oda.asama = 'yazma';
  oda.tur += 1;
  oda.adim = 0;
  oda.mod = MODLAR.some((m) => m.id === mod) ? mod : 'klasik';
  oda.ek = !!ek;
  oda.harf = oda.mod === 'harf' ? HARFLER[Math.floor(rastgele() * HARFLER.length)] : '';
  oda.cevaplar = {};
  oda.cumleler = [];
  oda.acik = 0;
  oda.oylar = {};
  return true;
}

export function cevapVer(oda, id, tur, adim, metin, rastgele = Math.random) {
  if (oda.asama !== 'yazma' || tur !== oda.tur || adim !== oda.adim) return false;
  if (!oda.oyuncular.some((o) => o.id === id)) return false;
  const temiz = temizle(metin, SINIR.cevap);
  if (!temiz || !harfUyar(temiz, oda.harf)) return false;
  (oda.cevaplar[id] ??= {})[soruSimdi(oda).id] = temiz;
  herkesYazdiysaGec(oda, rastgele);
  return true;
}

function herkesYazdiysaGec(oda, rastgele) {
  if (oda.oyuncular.every((o) => yazdiMi(oda, o.id))) adimiGec(oda, rastgele);
}

/**
 * Sıradaki soruya geçer; son sorudaysa cümleleri kurar. Kurucu, bekletenleri atlamak
 * ya da süre bitince de çağırır: eksik cevaplar hazır listeden doldurulur.
 */
export function adimiGec(oda, rastgele = Math.random) {
  if (oda.asama !== 'yazma') return false;
  const soru = soruSimdi(oda);
  for (const o of oda.oyuncular) {
    (oda.cevaplar[o.id] ??= {})[soru.id] ||= rastgeleCevap(soru.id, oda.harf, rastgele);
  }
  const liste = sorular(oda.ek);
  if (oda.adim < liste.length - 1) {
    oda.adim += 1;
    return true;
  }
  const yazanlar = oda.oyuncular.map((o) => o.id);
  const cevaplar = yazanlar.map((id) => {
    for (const s of liste) oda.cevaplar[id][s.id] ||= rastgeleCevap(s.id, oda.harf, rastgele);
    return oda.cevaplar[id];
  });
  oda.cumleler = cumleKur(cevaplar, liste, rastgele).map((c) => c.map((p) => ({ ...p, yazan: yazanlar[p.yazan] })));
  oda.asama = 'okuma';
  oda.acik = 1;
  return true;
}

export function sonraki(oda) {
  if (oda.asama !== 'okuma') return false;
  if (oda.acik < oda.cumleler.length) oda.acik += 1;
  else oda.asama = 'oylama';
  return true;
}

export function oyVer(oda, id, tur, sira) {
  if (oda.asama !== 'oylama' || tur !== oda.tur) return false;
  if (!oda.oyuncular.some((o) => o.id === id)) return false;
  if (!Number.isInteger(sira) || sira < 0 || sira >= oda.cumleler.length) return false;
  oda.oylar[id] = sira;
  if (oda.oyuncular.every((o) => Object.hasOwn(oda.oylar, o.id))) oylamayiBitir(oda);
  return true;
}

export function oySayilari(oda) {
  const say = oda.cumleler.map(() => 0);
  for (const i of Object.values(oda.oylar)) say[i] += 1;
  return say;
}

/** Her oy, o cümleye parça yazan herkese 1 puan getirir. */
export function oylamayiBitir(oda) {
  if (oda.asama !== 'oylama') return false;
  const say = oySayilari(oda);
  oda.cumleler.forEach((cumle, i) => {
    for (const id of new Set(cumle.map((p) => p.yazan))) {
      const o = oda.oyuncular.find((x) => x.id === id);
      if (o) o.puan += say[i];
    }
  });
  oda.asama = 'sonuc';
  return true;
}

/** Oyunculara gönderilen hal: yazma bitmeden kimsenin cevabı dışarı çıkmaz. */
export function gorunum(oda) {
  const { cevaplar, cumleler, oylar, ...acikBilgi } = oda;
  return {
    ...acikBilgi,
    yazanlar: oda.asama === 'yazma' ? Object.keys(cevaplar).filter((id) => yazdiMi(oda, id)) : [],
    cumleler: oda.asama === 'okuma' ? cumleler.slice(0, oda.acik) : cumleler,
    toplam: cumleler.length,
    oyVerenler: Object.keys(oylar),
    sayilar: oda.asama === 'sonuc' ? oySayilari(oda) : [],
  };
}
