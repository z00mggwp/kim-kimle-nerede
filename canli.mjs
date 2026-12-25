import { chromium } from 'playwright-core';
import { AKTARICILAR } from './public/ag.js';
import { baglan } from './public/mqtt.js';

for (const adres of AKTARICILAR) {
  const konu = 'kkn-deneme/' + Math.random().toString(36).slice(2);
  const sonuc = await new Promise((bitti) => {
    const z = setTimeout(() => { b.kapat(); bitti('OLMADI'); }, 15000);
    const b = baglan({
      adres, konu,
      durum: (ok) => ok && b.yayinla(konu, new Uint8Array([1, 2, 3])),
      mesaj: () => { clearTimeout(z); b.kapat(); bitti('TAMAM'); },
    });
  });
  console.log(adres, sonuc);
}

const URL_ = 'https://z00mggwp.github.io/kim-kimle-nerede/';
const br = await chromium.launch({ channel: 'chrome' });
const hatalar = [];
const sayfa = async () => {
  const p = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', (e) => hatalar.push(e.message));
  p.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
  return p;
};
const a = await sayfa(), b = await sayfa();
const t0 = Date.now();
await a.goto(URL_); await a.fill('#ad', 'Deniz'); await a.click('text=Oda kur');
const kod = await a.textContent('.kod');
await b.goto(URL_ + '?oda=' + kod); await b.fill('#ad', 'Ece'); await b.click('text=Odaya katıl');
await a.waitForSelector('text=Oyuncular · 2');
console.log('katilim ms', Date.now() - t0);
await a.click('text=Başlat');
const t1 = Date.now();
for (let i = 0; i < 6; i++) {
  for (const p of [a, b]) {
    await p.waitForFunction((i) => document.querySelectorAll('.noktalar i.bitti').length === i && !document.querySelector('.bekle') && document.querySelector('#cevap'), i);
    await p.click('button.zar'); await p.click('button:has-text("Gönder")');
  }
}
console.log('alti soru ms', Date.now() - t1);
await b.waitForSelector('text=Hikâye 1/2');
await a.click('text=Sıradaki hikâye'); await a.click('text=Oylamaya geç');
for (const p of [a, b]) { await p.waitForSelector('text=En komiği hangisi?'); await p.locator('.secenek').first().click(); }
await b.waitForSelector('text=Turun hikâyeleri');
console.log('TAM TUR OK', hatalar);
await br.close();
process.exit(0);
