# Kim Kimle Nerede?

Hani şu herkesin gizlice bir şeyler yazdığı, sonunda “Muhtar, bir keçiyle, hamamda, gece üçte, ağlaya ağlaya halay çekmiş” çıkan oyun. Artık telefondan, herkes kendi yerinden.

**Oyna:** https://z00mggwp.github.io/kim-kimle-nerede/

![Lobi, yazma ve hikâye ekranları](docs/ekran.png)

## Nasıl oynanır

1. Adını yaz, **Oda kur**.
2. Davet bağlantısını ya da 6 karakterlik oda kodunu arkadaşlarına gönder (2–12 kişi).
3. Herkes kimseye göstermeden yazar: kim, kimle, nerede, ne zaman, nasıl, ne yapmış. İstersen “kim görmüş, ne demiş” de eklenir. Aklına bir şey gelmezse 🎲.
4. Cevaplar karışır, hikâyeler tek tek açılır.
5. En komiğine oy verin. O hikâyeye parça yazan herkes, gelen her oy için 1 puan alır.

Kurucunun sayfayı açık tutması gerekir; oyun onun telefonunda döner.

## Nasıl çalışıyor

Kendi sunucusu yok. Site düz HTML/CSS/JavaScript; hiçbir kütüphaneye bağlı değil ve derleme adımı yok. Telefonlar arasındaki mesajlar herkese açık MQTT aktarıcılarından (Eclipse, EMQX ve HiveMQ; hepsine birden bağlanılır, biri yetişirse olur) geçer ve oda kodundan türetilen anahtarla şifrelenir.

Bu, arkadaş arasında bir parti oyunu için yeterli bir korumadır, gizli bilgi için değil: oda kodunu bilen herkes odayı okuyabilir. Oyuna gerçek adres, telefon ya da parola yazmayın.

## Geliştirme

```bash
npm start   # http://localhost:8080
npm test
```

Node 22 yeterli, `npm install` gerekmez. Katkı için [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisans

[MIT](LICENSE)
