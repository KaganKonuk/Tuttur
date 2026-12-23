# SameWord

Gerçek zamanlı, çok oyunculu Türkçe kelime eşleştirme oyunu. Oyuncular aynı anda kelime girer; takım arkadaşları ortak kelimeyi yakaladığında puan kazanır.

## Modlar ve Kurallar

- **Takımlı Mod (2–4 takım, 2'şer oyuncu):** Oda kodu üzerinden koltuklara yerleşilir. `tr-TR` normalizasyonu uygulanır, tekrar eden kelimeler engellenir ve 5 puana ulaşan takım (veya beraberlikte `co-winner`) kazanır. Bağlantı kopmalarında 30 saniyelik koltuk koruması ve `OFFLINE` durumu çalışır.
- **2 Kişilik Mod (1 takım × 2 oyuncu):** İki oyuncu ortak kelimeyi bulduğu anda puan sınırı beklenmeden doğrudan oyunu başlatma / lobi ekranına döner.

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