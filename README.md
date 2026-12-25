# TUTTUR

Gerçek zamanlı, çok oyunculu Türkçe kelime eşleştirme oyunu. Oyuncular aynı anda kelime girer; takım arkadaşları ortak kelimeyi yakaladığında kazanır.

Oyna: **https://tuttur.onrender.com/**

## Modlar ve Kurallar

- **Takımlı Mod (2–4 takım, 2'şer oyuncu):** Oda kodu üzerinden koltuklara yerleşilir. Her tur 20 saniyedir ve süreyi sunucu tutar; oyun en fazla 10 tur sürer. Sıralamayı bitirme sırası belirler: ortak kelimeyi ilk bulan takım 1., sonraki 2. olur; tüm takımlar bitirince veya 10. tur dolunca sıralama gösterilir. Turlar arasında 2,5 saniyelik bir pencere yeni turu ve önceki turun sonucunu duyurur; 20 saniye bundan sonra başlar. Eşleşemeyen takımlar eşleşenlerin ardından gönderdikleri kelime sayısına, eşitlikte toplam cevap süresine göre sıralanır; tam eşitlikte sıra paylaşılır. `tr-TR` normalizasyonu uygulanır, tekrar eden kelimeler engellenir. Diğer takımların kelimeleri, kendi takımın bitirene kadar gizlidir. Sonuç tablosundaki puan yalnızca gösterim içindir (1. turda tutturan 10, 10. turda 1); sıralamayı etkilemez.
- **Bağlantı Kopması:** Lobide ve Serbest maçta kopan oyuncunun yeri 30 saniye korunur; her kopmada süre baştan başlar. Takımlı maç, koltuğu maç bitene kadar tutar. Odada bağlı kimse kalmazsa oda 5 dakika bekler. Oda sahibi takımlı maçta 30 saniyeden uzun kopuk kalırsa veya diğerleri lobideyken sonuç ekranında 1 dakika beklerse yetki bağlı bir oyuncuya geçer.
- **Serbest (2–4 oyuncu):** Her tur 20 saniyedir. Yalnızca odadaki tüm oyuncular aynı kelimeyi (`tr-TR` kurallarıyla) yazarsa maç kazanılır; kısmi eşleşme veya eksik cevap sayılmaz, yeni tur başlar. Sıralama ve tur sınırı yoktur; bir kelime oyunda bir kez kullanılabilir.
- **Başlangıç:** Takımlı modda tüm koltuklar dolu olmalıdır; odaya giren son oyuncu koltukları doldurunca kendiliğinden veya oda sahibi başlatınca, Serbest modda yalnızca oda sahibi başlatınca 5 saniyelik "Hazır ol" geri sayımı görünür. Oyuncular girişte avatar seçer.
- **Maç Sonu:** Takımlı modda kazananlar ve sıralama tablosu, her oyuncu "Devam et" (lobiye döner) veya "Odadan ayrıl" seçene kadar ekranda kalır; yeni maç, herkes sonuç ekranından çıkınca başlatılabilir. Serbest modda sonuç 2,5 saniye görünür, ardından oda lobiye döner. Son maçın sıralaması ve her oyuncunun tur tur kelimeleri lobide sağdaki "Önceki maç" kutusunda kalır.
- **Oyuncu Çıkarma:** Oda sahibi maçlar arasında ✕ ile başka bir oyuncuyu odadan çıkarabilir; önce onay sorulur. Bu bir yasak değildir; oyuncu oda koduyla yeniden katılabilir.
- **Davet:** Lobideki "Davet bağlantısını kopyala", oda kodu dolu gelen bir bağlantı verir (`/?oda=KOD`).
- **İzleyiciler:** Maç sürerken oda koduyla gelenler izleyici olarak katılır (odada en fazla 16 kişi); maç bitene kadar kelime ve mesaj yazamaz, koltuk seçemez. Serbest maçta boş yer varsa izleyiciye katılmak isteyip istemediği sorulur; kabul eden sıradaki turda oyuna girer.
- **Maçtan Ayrılma:** Serbest maçta biri ayrılırsa veya 30 saniye bağlantısız kalırsa, en az iki oyuncu kaldıkça maç sürer. Takımlı maç, bir oyuncu odadan ayrılınca biter.
- **Lobiye Dönme:** Maç sırasında "Lobiye dön" oyuncuyu maçtan çıkarır ama odada tutar. Yeterli oyuncu (Serbest) veya en az iki tam takım kaldıkça maç diğerleri için sürer; oyuncu isterse "Maçı izle" ile izleyici olur.
- **Mod Değiştirme:** Oda sahibi lobide modu (Serbest, 2, 3 veya 4 takım) değiştirebilir; herkes yedeklere geçer. Odadaki oyuncuların sığmadığı mod seçilemez.
- **Bildirimler:** Katılma, ayrılma, oda sahibi değişimi, maç başlangıcı, maçın oyuncu eksikliğiyle bitmesi ve takım karıştırma 3 saniyelik küçük bir pencereyle duyurulur.
- **Sohbet:** Oda açıldıktan sonra her ekranda görünür; mesaj yalnızca lobide ve maç bittikten sonra yazılabilir. Son 100 mesaj, oda var oldukça maçlar arasında da korunur.
- **Koltuklar:** Takımlı modda koltuklar lobide değiştirilebilir; "Kalk" ile koltuk boşaltılır, böylece dolu takımlar arasında da yer değiştirilebilir; ayakta kalanlar sağdaki "Yedekler" panelinde görünür. "Tekrar oyna" yeni takımlarla başlar. Oda sahibi 🎲 ile bağlı oyuncuları takımlara rastgele dağıtabilir.
- **Tek Başına Test:** Serbest mod tek oyuncuyla da başlatılabilir; turlar ilerler ama eşleşme olmaz. Takımlı mod, boş koltuk varken başlamaz. Oyun sürerken gelenler izleyici olur.

## Teknolojiler

- **Frontend:** React, TypeScript, Vite (`src/`)
- **Backend & Gerçek Zamanlı İletişim:** Node.js, TypeScript (`tsx`), Socket.io (`server/`)
- **Test & Tip Kontrolü:** Vitest, `tsc` (`tsconfig.app.json`, `tsconfig.server.json`)

## Kurulum ve Geliştirme

Node.js 22.12 veya üstü gerekir.

```sh
npm install
npm run dev        # istemci http://localhost:5173, sunucu 3001
npm test
npm run typecheck
npm run build      # tip kontrolü + dist/
npm start          # dist/ ve Socket.io tek porttan: http://localhost:3001
```

Windows PowerShell betikleri engelliyorsa `npm` yerine `npm.cmd` yaz.

## Yayınlama

Tek bir Node.js servisi yeterlidir; veritabanı gerekmez.

- **Derleme:** `npm ci --include=dev && npm run build`
- **Başlatma:** `npm start`
- **Sağlık kontrolü:** `/health`

| Ortam değişkeni | Açıklama |
| --- | --- |
| `PORT` | Dinlenecek port (varsayılan 3001). Çoğu barındırma servisi kendisi verir. |
| `CLIENT_IP_HEADER` | Oyuncunun IP adresini taşıyan, proxy'nin yazdığı başlık. Varsayılan olarak kapalıdır. |

- **Proxy ve hız sınırı:** Oda açma ve hatalı kod denemeleri IP başına 30 saniyede 20 ile sınırlıdır. Render veya Railway gibi bir proxy arkasında `CLIENT_IP_HEADER` ayarlanmazsa tüm oyuncular bu sınırı paylaşır. Railway için `x-real-ip`, Render için `cf-connecting-ip` ile başla ve yayından sonra doğrula. Yalnızca proxy'nin her istekte üzerine yazdığı bir başlık kullan ve proxy yokken boş bırak; yoksa oyuncular adreslerini taklit edip sınırı aşabilir.
- **HTTPS:** "Davet bağlantısını kopyala" yalnızca HTTPS'te veya `localhost`'ta çalışır; tarayıcılar panoya erişime başka yerde izin vermez.
- **Tek kopya:** Odalar bellekte tutulur. Sunucu yeniden başlarsa veya uykuya geçerse açık odalar silinir; birden fazla kopya çalıştırma.

## Lisans

[MIT](LICENSE)
