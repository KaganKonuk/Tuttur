# TUTTUR

Gerçek zamanlı, çok oyunculu Türkçe kelime eşleştirme oyunu. Oyuncular aynı anda kelime girer; takım arkadaşları ortak kelimeyi yakaladığında kazanır.

## Modlar ve Kurallar

- **Takımlı Mod (2–4 takım, 2'şer oyuncu):** Oda kodu üzerinden koltuklara yerleşilir. Her tur 20 saniyedir ve süreyi sunucu tutar; oyun en fazla 10 tur sürer. Puan yoktur: ortak kelimeyi ilk bulan takım 1., sonraki 2. olur; tüm takımlar bitirince veya 10. tur dolunca sıralama gösterilir. Eşleşemeyen takımlar eşleşenlerin ardından gönderdikleri kelime sayısına, eşitlikte toplam cevap süresine göre sıralanır; tam eşitlikte sıra paylaşılır. `tr-TR` normalizasyonu uygulanır, tekrar eden kelimeler engellenir. Diğer takımların kelimeleri, kendi takımın bitirene kadar gizlidir. Bağlantı kopmalarında 30 saniyelik koltuk koruması ve `OFFLINE` durumu çalışır.
- **2 Kişilik Mod (1 takım × 2 oyuncu):** İki oyuncu ortak kelimeyi bulduğu anda puan sınırı beklenmeden doğrudan oyunu başlatma / lobi ekranına döner.
- **Başlangıç:** Son koltuk dolunca (veya oda sahibi başlatınca) 7 saniyelik "Hazır ol" geri sayımı görünür. Oyuncular girişte avatar seçer.
- **Eksik Kadroyla Test:** Oda sahibi, boş koltuklar varken (tek başına bile) oyunu başlatabilir. Boş koltuklar beklenmez; takım arkadaşı olmayan oyuncu eşleşme yapamaz ve sıralamaya giremez. Oyun sürerken odaya yeni oyuncu katılamaz.

## Teknolojiler

- **Frontend:** React, TypeScript, Vite (`src/`)
- **Backend & Gerçek Zamanlı İletişim:** Node.js, TypeScript (`tsx`), Socket.io (`server/`)
- **Test & Tip Kontrolü:** Vitest, `tsc` (`tsconfig.app.json`, `tsconfig.server.json`)

## Kurulum ve Geliştirme

```powershell
npm.cmd install
npm.cmd test
npm.cmd run typecheck
npm.cmd run dev