import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../public/game.js';
import { HAZIR } from '../public/kelimeler.js';

const cevap = (ad, ek = false) => Object.fromEntries(O.sorular(ek).map((s) => [s.id, `${ad}-${s.id}`]));

function odaHazirla(n, secim) {
  const oda = O.odaKur('p0', 'Ali');
  for (let i = 1; i < n; i++) O.katil(oda, `p${i}`, `Oyuncu ${i}`);
  O.baslat(oda, secim);
  return oda;
}

const yaz = (oda, id, metin) => O.cevapVer(oda, id, oda.tur, oda.adim, metin);

function hepsiniYaz(oda) {
  while (oda.asama === 'yazma') {
    const adim = oda.adim;
    for (const o of [...oda.oyuncular]) if (oda.adim === adim) yaz(oda, o.id, `${o.id}-${adim}`);
  }
}

test('her cevap tam bir kez kullanılır, parçalar farklı kişilerden gelir', () => {
  for (let n = 2; n <= 12; n++) {
    for (let deneme = 0; deneme < 30; deneme++) {
      const cevaplar = Array.from({ length: n }, (_, i) => cevap(i));
      const cumleler = O.cumleKur(cevaplar, O.SORULAR);
      assert.equal(cumleler.length, n);
      assert.equal(new Set(cumleler.flat().map((p) => p.metin)).size, n * 6);
      for (const c of cumleler) {
        const farkli = new Set(c.map((p) => p.yazan)).size;
        // n >= 6 iken kaymalar tek karıştırmadan gelir: altı parça altı ayrı kişiden.
        if (n >= 6) assert.equal(farkli, 6);
        else assert.ok(farkli >= 2 || n === 2);
      }
    }
  }
});

test('sorular tek tek gelir; sonra okuma, oylama ve sonuç', () => {
  const oda = odaHazirla(3);
  assert.equal(yaz(oda, 'p0', 'gizli-söz'), true);
  assert.deepEqual(O.gorunum(oda).yazanlar, ['p0']);
  assert.equal(JSON.stringify(O.gorunum(oda)).includes('gizli-söz'), false, 'cevaplar sızmamalı');
  yaz(oda, 'p1', 'b');
  assert.equal(oda.adim, 0);
  yaz(oda, 'p2', 'c');
  assert.equal(oda.adim, 1);
  assert.deepEqual(O.gorunum(oda).yazanlar, []);
  assert.equal(O.cevapVer(oda, 'p0', 1, 0, 'geç kalan'), false);
  hepsiniYaz(oda);
  assert.equal(oda.asama, 'okuma');
  assert.equal(O.gorunum(oda).cumleler.length, 1, 'açılmamış hikâye gönderilmez');
  O.sonraki(oda);
  O.sonraki(oda);
  O.sonraki(oda);
  assert.equal(oda.asama, 'oylama');
  for (const id of ['p0', 'p1', 'p2']) O.oyVer(oda, id, 1, 0);
  assert.equal(oda.asama, 'sonuc');
  const yazanlar = new Set(oda.cumleler[0].map((p) => p.yazan));
  for (const o of oda.oyuncular) assert.equal(o.puan, yazanlar.has(o.id) ? 3 : 0);
  assert.equal(O.baslat(oda), true);
  assert.equal(oda.tur, 2);
});

test('boş, eski turdan ya da yabancıdan gelen cevap ve oy reddedilir', () => {
  const oda = odaHazirla(2);
  assert.equal(yaz(oda, 'p0', '   '), false);
  assert.equal(O.cevapVer(oda, 'p0', 7, 0, 'a'), false);
  assert.equal(yaz(oda, 'yabanci', 'a'), false);
  assert.equal(O.oyVer(oda, 'p0', 1, 0), false);
});

test('bekleten oyuncu çıkarılınca ya da atlanınca tur tıkanmaz', () => {
  const oda = odaHazirla(3);
  yaz(oda, 'p0', 'a');
  yaz(oda, 'p1', 'b');
  O.cikar(oda, 'p2');
  assert.equal(oda.adim, 1);
  while (oda.asama === 'yazma') O.adimiGec(oda);
  assert.equal(oda.cumleler.length, 2);
  assert.ok(oda.cumleler.flat().every((p) => p.metin));
});

test('tek harf modu başka harfi kabul etmez, boşları harfe uygun doldurur', () => {
  const oda = odaHazirla(2, { mod: 'harf' });
  assert.ok(O.HARFLER.includes(oda.harf));
  const yanlis = oda.harf === 'Z' ? 'a' : 'zz';
  assert.equal(yaz(oda, 'p0', yanlis), false);
  assert.equal(yaz(oda, 'p0', oda.harf.toLocaleLowerCase('tr') + 'xx'), true);
  assert.equal(O.harfUyar('"istanbul', 'İ'), true);
});

test('Türkçe ekler: yoksa eklenir, varsa dokunulmaz', () => {
  const nerede = { hamam: 'hamamda', park: 'parkta', 'iş yeri': 'iş yerinde', 'düğün salonu': 'düğün salonunda', oda: 'odada', Ankara: 'Ankara’da', ev: 'evde', hamamda: 'hamamda', 'buzdolabının içinde': 'buzdolabının içinde', 'pazar yeri': 'pazar yerinde', kapı: 'kapıda' };
  for (const [a, b] of Object.entries(nerede)) assert.equal(O.ekle('nerede', a), b, a);
  const kimle = { keçi: 'keçiyle', muhtar: 'muhtarla', Ayşe: 'Ayşe’yle', 'bir deve': 'bir deveyle', 'bir keçiyle': 'bir keçiyle', 'muhtar ile': 'muhtar ile', kola: 'kolayla', kaynanasıyla: 'kaynanasıyla' };
  for (const [a, b] of Object.entries(kimle)) assert.equal(O.ekle('kimle', a), b, a);
  assert.equal(O.ekle('kim', 'keçi'), 'keçi');
  // Hazır cevaplara ikinci bir ek binmemeli.
  for (const id of ['kimle', 'nerede']) for (const x of HAZIR[id]) assert.equal(O.ekle(id, x), x, x);
});

test('ek sorular, ad ve oyuncu sınırı, büyük harf', () => {
  const oda = O.odaKur('p0', '  çok   uzun bir oyuncu adı yazdım  ');
  assert.equal(oda.oyuncular[0].ad.length <= O.SINIR.ad, true);
  for (let i = 1; i < 20; i++) O.katil(oda, `p${i}`, 'x');
  assert.equal(oda.oyuncular.length, O.SINIR.oyuncu);
  assert.equal(O.sorular(true).length, 8);
  assert.equal(O.duzYazi([{ metin: 'işçi' }]), 'İşçi');
  for (const s of O.sorular(true)) assert.ok(HAZIR[s.id].length >= 8, s.id);
});

test('tek harf modunda her soru ve harf için hazır cevap var', () => {
  for (const s of O.sorular(true))
    for (const h of O.HARFLER) assert.ok(HAZIR[s.id].some((x) => O.harfUyar(x, h)), `${s.id} ${h}`);
});
