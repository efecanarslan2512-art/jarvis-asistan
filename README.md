# Jarvis — Kişisel Asistan (v2)

Efecan için futbol + bilişim temalı, koyu, Türkçe kişisel asistan. Tek sayfa, bağımlılıksız statik site (Cloudflare Worker + statik dosyalar). Tüm veriler tarayıcıda (localStorage) saklanır.

Canlı adres: https://jarvis-asistan-36yrmt.freebuff.site

## Özellikler

- **PWA:** `manifest.webmanifest`, `sw.js` service worker, PNG ikonlar (192 / 512 / maskable) ve apple-touch-icon. iPhone Safari'de Paylaş → Ana Ekrana Ekle ile tam ekran açılır, çevrimdışıyken de kabuk yüklenir. Üstte bir kez kapatılabilen kurulum ipucu.
- **Tema:** Gece Maçı, Terminal, Yılbaşı, Otomatik (Aralık'ta Yılbaşı, gündüz Terminal, gece Gece Maçı). Saha çizgileri + terminal ızgarası dokusu, yeşil saha ve camgöbeği kod aksanı.
- **Sohbet:** çoklu sohbet geçmişi, başlıklar, Pollinations ile ücretsiz anahtarsız sohbet ya da Ayarlar'dan kendi OpenAI uyumlu API anahtarı + model + adres. Sesli okuma (TTS) ve mikrofon (tarayıcı konuşma tanıma).
- **Komutlar:** görev ekle/listele/tamamla/sil/temizle, not al/listele, hatırlat, ara, tema değiştir, hesapla, hava durumu, pomodoro, saat/tarih, yeni sohbet.
- **Görevler, notlar, hatırlatmalar:** ekleme, işaretleme, silme; hatırlatmalar sayfa içi bildirim + tarayıcı bildirimi + ses.
- **Araçlar:** Pomodoro (25/5), güvenli hesap makinesi, birim çevirici (uzunluk, ağırlık, sıcaklık, veri, hız).
- **Gmail / Google Takvim:** Google Identity Services ile kendi hesabınla giriş (Ayarlar'a Google Client ID girilirse). Gmail: son mailler, arama, maili açma, okundu işaretleme. Takvim: yaklaşan 30 günün etkinlikleri. Client ID yoksa yalnızca açıklama + bağlantılar; sahte veri gösterilmez.
- **GitHub:** Ayarlar'dan kullanıcı adı (ve isteğe bağlı erişim anahtarı) girilince depolar ve son commit'ler. Girilmezse bağlantı + açıklama.
- **Futbol köşesi:** Open-Meteo ile hava durumu (varsayılan Çorlu, şehir seçilebilir), Süper Lig puan durumu / fikstür / günün maçları ve Futbol Sitesi (Doksan) bağlantıları. Canlı skor verisi yoksa uydurulmaz.
- **Global arama (Ctrl+K):** görev, not, hatırlatma ve sohbetlerde arama. Klavye kısayolları: Ctrl+Shift+N yeni sohbet, Alt+1…9 sekmeler, Ctrl+/ kısayol listesi.
- **Cihaz bilgi kartı**, çevrimdışı not alma, JSON dışa/içe aktarma (yedek).
- **Erişilebilirlik:** belirgin odak halkaları, aria etiketleri, yüksek kontrast, `prefers-reduced-motion` desteği.

## Dosyalar

| Yol | Açıklama |
| --- | --- |
| `public/index.html` | Tek sayfa yapı, SVG ikon kitabı |
| `public/style.css` | Koyu futbol + bilişim teması, 4 tema, mobil alt çubuk, safe-area |
| `public/core.js` | Durum, tema, PWA, sekmeler, ayarlar, yedek, global arama, kısayollar |
| `public/chat.js` | Sohbet geçmişi, komutlar, yapay zeka, TTS, mikrofon |
| `public/tools.js` | Görevler, notlar, hatırlatmalar, pomodoro, hesap, çevirici, hava durumu |
| `public/cloud.js` | Gmail, Google Takvim, GitHub panelleri |
| `public/sw.js` | Service worker (ağ öncelikli, önbellek yedeği) |
| `public/manifest.webmanifest` | PWA manifest |
| `public/icons/` | PNG ikonlar (script ile üretilir) + `icon.svg` |
| `worker.js` | Cloudflare Worker: statik dosyalar + `/api/search` + `/api/health` |
| `tools/make-icons.mjs` | PNG ikonları bağımlılıksız üreten script |
| `freebuff-site.json` | Yayın manifesti |

## İkonları yeniden üretme

```bash
node tools/make-icons.mjs
```

## Yerel deneme

Statik dosyalar `public/` klasöründedir. `worker.js` Cloudflare Worker üzerinde çalışır; `/api/search` için worker gerekir. Salt arayüz için `public/` klasörünü herhangi bir statik sunucuyla açabilirsin (arama bağlantıları yine çalışır).

## Gmail'i kullanmak için (Efecan)

1. Google Cloud Console'da proje aç; **Gmail API** ve **Google Calendar API**'yi etkinleştir.
2. OAuth onay ekranında uygulamayı kendi hesabına aç, kendini test kullanıcısı olarak ekle.
3. **Kimlik bilgileri → OAuth istemci kimliği → Web uygulaması** oluştur.
4. Yetkili JavaScript kaynaklarına `https://jarvis-asistan-36yrmt.freebuff.site` adresini ekle.
5. Jarvis → Ayarlar → Google istemci kimliği alanına yapıştır, kaydet.
6. Gmail sekmesinde **Google ile giriş yap**'a bas. İstenen izinler: Gmail okuma + okundu işaretleme, Takvim okuma.
