import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../public/game.js';
import { HAZIR } from '../public/kelimeler.js';

const cevap = (ad, ek = false) => Object.fromEntries(O.sorular(ek).map((s) => [s.id, `${ad}-${s.id}`]));

function odaHazirla(n) {
  const oda = O.odaKur('p0', 'Ali');
  for (let i = 1; i < n; i++) O.katil(oda, `p${i}`, `Oyuncu ${i}`);
  O.baslat(oda);
  return oda;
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

test('herkes yazınca okumaya, sonra oylamaya ve sonuca geçilir', () => {
  const oda = odaHazirla(3);
  assert.equal(O.cevapVer(oda, 'p0', 1, cevap('a')), true);
  assert.equal(O.gorunum(oda).cumleler.length, 0);
  assert.equal(JSON.stringify(O.gorunum(oda)).includes('a-kim'), false, 'cevaplar sızmamalı');
  O.cevapVer(oda, 'p1', 1, cevap('b'));
  O.cevapVer(oda, 'p2', 1, cevap('c'));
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
  assert.equal(O.cevapVer(oda, 'p0', 1, { ...cevap('a'), nerede: '   ' }), false);
  assert.equal(O.cevapVer(oda, 'p0', 7, cevap('a')), false);
  assert.equal(O.cevapVer(oda, 'yabanci', 1, cevap('a')), false);
  assert.equal(O.oyVer(oda, 'p0', 1, 0), false);
});

test('bekleten oyuncu çıkarılınca tur tıkanmaz', () => {
  const oda = odaHazirla(3);
  O.cevapVer(oda, 'p0', 1, cevap('a'));
  O.cevapVer(oda, 'p1', 1, cevap('b'));
  O.cikar(oda, 'p2');
  assert.equal(oda.asama, 'okuma');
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
