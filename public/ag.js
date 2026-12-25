// Oda bağlantısı: mesajlar ortak bir MQTT aktarıcısından, oda koduyla şifrelenerek geçer.
import { baglan } from './mqtt.js';

export const AKTARICILAR = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const HARFLER = 'ABCDEFGHJKLMNPRSTUVYZ23456789';

/** İlk karakter aktarıcıyı, kalan beşi odayı belirler. */
export function kodUret(aktarici = 0) {
  const r = crypto.getRandomValues(new Uint8Array(5));
  return String(aktarici + 1) + [...r].map((x) => HARFLER[x % HARFLER.length]).join('');
}

export function kodGecerli(kod) {
  return new RegExp(`^[1-${AKTARICILAR.length}][${HARFLER}]{5}$`).test(kod);
}

async function ozet(metin) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin)));
}

export async function odayaBaglan(kod, { kurucuMu, mesaj, durum }) {
  const kimlik = [...(await ozet('konu:' + kod))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  const anahtar = await crypto.subtle.importKey('raw', await ozet('anahtar:' + kod), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const kok = `kimkimlenerede/1/${kimlik}`;
  const dinle = `${kok}/${kurucuMu ? 'kurucuya' : 'oyunculara'}`;
  const hedef = `${kok}/${kurucuMu ? 'oyunculara' : 'kurucuya'}`;

  // Yalnızca yerel denemelerde başka bir aktarıcı gösterilebilir.
  const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
  const adres = (yerel && new URLSearchParams(location.search).get('aktarici')) || AKTARICILAR[kod[0] - 1];

  const bag = baglan({
    adres,
    konu: dinle,
    durum,
    async mesaj({ veri }) {
      try {
        const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: veri.slice(0, 12) }, anahtar, veri.slice(12));
        mesaj(JSON.parse(new TextDecoder().decode(acik)));
      } catch {
        // Bozuk ya da başkasına ait mesaj: yok say.
      }
    },
  });

  return {
    async gonder(nesne) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sifreli = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, new TextEncoder().encode(JSON.stringify(nesne))),
      );
      const veri = new Uint8Array(12 + sifreli.length);
      veri.set(iv);
      veri.set(sifreli, 12);
      bag.yayinla(hedef, veri);
    },
    kapat: () => bag.kapat(),
  };
}
