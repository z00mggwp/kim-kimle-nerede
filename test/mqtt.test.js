import test from 'node:test';
import assert from 'node:assert/strict';
import { coz, yayinPaketi, yayinCoz } from '../public/mqtt.js';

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
