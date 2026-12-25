// Küçük bir MQTT 3.1.1 istemcisi (WebSocket, yalnızca QoS 0). Bağımlılık yok.
const yazi = new TextEncoder();
const oku = new TextDecoder();

function uzunluk(n) {
  const b = [];
  do {
    let x = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) x |= 128;
    b.push(x);
  } while (n > 0);
  return b;
}

const metin = (s) => {
  const b = yazi.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
};

const paket = (bas, govde) => new Uint8Array([bas, ...uzunluk(govde.length), ...govde]);

export const baglanPaketi = (kimlik) =>
  paket(0x10, [...metin('MQTT'), 4, 2, 0, 30, ...metin(kimlik)]);
export const abonePaketi = (konu) => paket(0x82, [0, 1, ...metin(konu), 0]);
export const yayinPaketi = (konu, veri) => paket(0x30, [...metin(konu), ...veri]);
export const PING = new Uint8Array([0xc0, 0]);

/** Tampondaki tam paketleri ayırır; yarım kalanı geri verir. */
export function coz(tampon) {
  const paketler = [];
  let i = 0;
  while (i + 1 < tampon.length) {
    let n = 0;
    let carpan = 1;
    let j = i + 1;
    let tamam = false;
    while (j < tampon.length && j <= i + 4) {
      n += (tampon[j] & 127) * carpan;
      carpan *= 128;
      if ((tampon[j++] & 128) === 0) {
        tamam = true;
        break;
      }
    }
    if (!tamam || j + n > tampon.length) break;
    paketler.push({ tip: tampon[i] >> 4, bayrak: tampon[i] & 15, govde: tampon.slice(j, j + n) });
    i = j + n;
  }
  return { paketler, kalan: tampon.slice(i) };
}

export function yayinCoz({ bayrak, govde }) {
  const k = (govde[0] << 8) | govde[1];
  const atla = bayrak & 6 ? 2 : 0;
  return { konu: oku.decode(govde.slice(2, 2 + k)), veri: govde.slice(2 + k + atla) };
}

/** Koparsa kendiliğinden yeniden bağlanır. */
export function baglan({ adres, konu, mesaj, durum }) {
  let ws;
  let ping;
  let bekleme;
  let zaman;
  let kapali = false;
  let hazir = false;

  function ac() {
    let kalan = new Uint8Array(0);
    ws = new WebSocket(adres, 'mqtt');
    ws.binaryType = 'arraybuffer';
    zaman = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => {
      const kimlik = 'kkn' + Math.random().toString(36).slice(2, 12);
      ws.send(baglanPaketi(kimlik));
    };
    ws.onmessage = (e) => {
      const gelen = new Uint8Array(e.data);
      const tampon = new Uint8Array(kalan.length + gelen.length);
      tampon.set(kalan);
      tampon.set(gelen, kalan.length);
      const sonuc = coz(tampon);
      kalan = sonuc.kalan;
      for (const p of sonuc.paketler) {
        if (p.tip === 2 && p.govde[1] === 0) ws.send(abonePaketi(konu));
        else if (p.tip === 9) {
          clearTimeout(zaman);
          hazir = true;
          ping = setInterval(() => ws.send(PING), 20000);
          durum(true);
        } else if (p.tip === 3) mesaj(yayinCoz(p));
      }
    };
    ws.onclose = () => {
      clearTimeout(zaman);
      clearInterval(ping);
      hazir = false;
      if (kapali) return;
      durum(false);
      bekleme = setTimeout(ac, 1500);
    };
  }
  ac();

  return {
    yayinla(k, veri) {
      if (hazir && ws.readyState === 1) ws.send(yayinPaketi(k, veri));
    },
    kapat() {
      kapali = true;
      clearTimeout(bekleme);
      ws.close();
    },
  };
}
