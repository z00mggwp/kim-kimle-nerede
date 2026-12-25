// Oda bağlantısı: mesajlar ortak bir MQTT aktarıcısından, oda koduyla şifrelenerek geçer.
import { baglan } from './mqtt.js';

// Hepsine birden bağlanılır: bir ağ birini engelliyorsa diğerleri yeter.
// İlki 443 numaralı (normal https) kapıdadır; kısıtlı ağlardan da geçer.
export const AKTARICILAR = [
  'wss://mqtt.eclipseprojects.io/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const HARFLER = 'ABCDEFGHJKLMNPRSTUVYZ23456789';

export function kodUret() {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return [...r].map((x) => HARFLER[x % HARFLER.length]).join('');
}

export function kodGecerli(kod) {
  return new RegExp(`^[${HARFLER}]{6}$`).test(kod);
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

  // Yalnızca yerel denemelerde başka aktarıcılar gösterilebilir.
  const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
  const deneme = yerel ? new URLSearchParams(location.search).getAll('aktarici') : [];

  // Aynı mesaj birkaç aktarıcıdan gelebilir; rastgele başlangıç değeri onu tanıtır.
  const gorulen = new Set();
  async function coz({ veri }) {
    const iz = veri.slice(0, 12).join();
    if (gorulen.has(iz)) return;
    gorulen.add(iz);
    if (gorulen.size > 500) gorulen.delete(gorulen.values().next().value);
    try {
      const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: veri.slice(0, 12) }, anahtar, veri.slice(12));
      mesaj(JSON.parse(new TextDecoder().decode(acik)));
    } catch {
      // Bozuk ya da başkasına ait mesaj: yok say.
    }
  }

  const baglar = [];
  for (const adres of deneme.length ? deneme : AKTARICILAR) {
    baglar.push(baglan({
      adres,
      konu: dinle,
      mesaj: coz,
      // Her yeni bağlantı bildirilir; "koptu" ancak hiçbiri kalmayınca.
      durum: (ok) => durum(ok || baglar.some((b) => b.hazirMi())),
    }));
  }

  return {
    async gonder(nesne) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sifreli = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, anahtar, new TextEncoder().encode(JSON.stringify(nesne))),
      );
      const veri = new Uint8Array(12 + sifreli.length);
      veri.set(iv);
      veri.set(sifreli, 12);
      for (const b of baglar) b.yayinla(hedef, veri);
    },
    yenile: () => baglar.forEach((b) => b.yenile()),
    kapat: () => baglar.forEach((b) => b.kapat()),
  };
}
