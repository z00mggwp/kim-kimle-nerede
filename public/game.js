// Oyunun saf mantığı: hem tarayıcıda hem testlerde çalışır.

export const SORULAR = [
  { id: 'kim', soru: 'Kim?', ornek: 'Mahallenin muhtarı' },
  { id: 'kimle', soru: 'Kimle?', ornek: 'kaynanasıyla' },
  { id: 'nerede', soru: 'Nerede?', ornek: 'hamamda' },
  { id: 'nezaman', soru: 'Ne zaman?', ornek: 'gece üçte' },
  { id: 'nasil', soru: 'Nasıl?', ornek: 'ağlaya ağlaya' },
  { id: 'neyapmis', soru: 'Ne yapmış?', ornek: 'halay çekmiş' },
];

export const EK_SORULAR = [
  { id: 'kimgormus', soru: 'Kim görmüş?', ornek: 'bakkal amca', on: 'Bunu gören:' },
  { id: 'nedemis', soru: 'Gören ne demiş?', ornek: '"Bu iş burada bitmez!"', on: 'Demiş ki:' },
];

export const SINIR = { oyuncu: 12, ad: 16, cevap: 60 };

export const sorular = (ek) => (ek ? [...SORULAR, ...EK_SORULAR] : SORULAR);

export function temizle(metin, sinir) {
  return String(metin ?? '').replace(/\s+/g, ' ').trim().slice(0, sinir).trim();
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
      return { id: s.id, metin: cevaplar[yazan][s.id], on: s.on ?? '', yazan };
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
    ek: false,
    kurucu,
    oyuncular: [{ id: kurucu, ad: temizle(ad, SINIR.ad) || 'Kurucu', puan: 0 }],
    cevaplar: {},
    cumleler: [],
    acik: 0,
    oylar: {},
  };
}

export const yazdiMi = (oda, id) => Object.hasOwn(oda.cevaplar, id);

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
  if (oda.asama === 'yazma') {
    delete oda.cevaplar[id];
    herkesYazdiysaBitir(oda, rastgele);
  }
  delete oda.oylar[id];
  return true;
}

export function baslat(oda, ek = false) {
  if (!['lobi', 'sonuc'].includes(oda.asama) || oda.oyuncular.length < 2) return false;
  oda.asama = 'yazma';
  oda.tur += 1;
  oda.ek = !!ek;
  oda.cevaplar = {};
  oda.cumleler = [];
  oda.acik = 0;
  oda.oylar = {};
  return true;
}

export function cevapVer(oda, id, tur, cevap, rastgele = Math.random) {
  if (oda.asama !== 'yazma' || tur !== oda.tur) return false;
  if (!oda.oyuncular.some((o) => o.id === id)) return false;
  const temiz = {};
  for (const s of sorular(oda.ek)) {
    temiz[s.id] = temizle(cevap?.[s.id], SINIR.cevap);
    if (!temiz[s.id]) return false;
  }
  oda.cevaplar[id] = temiz;
  herkesYazdiysaBitir(oda, rastgele);
  return true;
}

function herkesYazdiysaBitir(oda, rastgele) {
  if (oda.oyuncular.every((o) => yazdiMi(oda, o.id))) yazmayiBitir(oda, rastgele);
}

/** Yazanların cevaplarıyla cümleleri kurar. Kurucu, bekletenleri atlamak için de çağırır. */
export function yazmayiBitir(oda, rastgele = Math.random) {
  const yazanlar = Object.keys(oda.cevaplar);
  if (oda.asama !== 'yazma' || yazanlar.length < 2) return false;
  oda.cumleler = cumleKur(yazanlar.map((id) => oda.cevaplar[id]), sorular(oda.ek), rastgele).map(
    (c) => c.map((p) => ({ ...p, yazan: yazanlar[p.yazan] })),
  );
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
    yazanlar: Object.keys(cevaplar),
    cumleler: oda.asama === 'okuma' ? cumleler.slice(0, oda.acik) : cumleler,
    toplam: cumleler.length,
    oyVerenler: Object.keys(oylar),
    sayilar: oda.asama === 'sonuc' ? oySayilari(oda) : [],
  };
}
