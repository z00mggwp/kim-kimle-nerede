import test from 'node:test';
import assert from 'node:assert/strict';
import { coz, yayinPaketi, yayinCoz, baglan } from '../public/mqtt.js';

test('yayın paketi parça parça gelse de çözülür', () => {
  const veri = new Uint8Array(500).map((_, i) => i % 251);
  const p = yayinPaketi('oda/ğüş', veri);
  const yarim = coz(p.slice(0, 100));
  assert.equal(yarim.paketler.length, 0);
  assert.equal(yarim.kalan.length, 100);
  const tam = coz(new Uint8Array([...p, ...p, 0x30]));
  assert.equal(tam.paketler.length, 2);
  assert.equal(tam.kalan.length, 1);
  const c = yayinCoz(tam.paketler[0]);
  assert.equal(c.konu, 'oda/ğüş');
  assert.deepEqual(c.veri, veri);
});

test('sessiz kalan ya da açılamayan bağlantı yenilenir', async (t) => {
  const soketler = [];
  class SahteWS {
    constructor() {
      this.readyState = 1;
      this.kapandi = false;
      soketler.push(this);
    }
    send() {}
    close() {
      this.kapandi = true;
    }
  }
  const durumlar = [];
  const bag = baglan({
    adres: 'wss://yok', konu: 'k', mesaj() {}, durum: (d) => durumlar.push(d), WS: SahteWS,
    sureler: { nabiz: 5, sessizlik: 20, acilis: 20, bekle: 5 },
  });
  t.after(() => bag.kapat());
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  soketler[0].onmessage({ data: new Uint8Array([0x90, 3, 0, 1, 0]).buffer });
  assert.equal(bag.hazirMi(), true);
  await bekle(80);
  assert.ok(soketler.length >= 2, 'yeni soket açılmalı');
  assert.equal(soketler[0].kapandi, true);
  assert.deepEqual(durumlar.slice(0, 2), [true, false]);
  // Henüz hazır olmayan bağlantı yenile() ile hemen baştan kurulur.
  const sayi = soketler.length;
  bag.yenile();
  assert.equal(soketler.length, sayi + 1);
});
