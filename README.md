# Jarvis — Kişisel Asistan (v2)

Efecan için futbol + bilişim temalı, Türkçe kişisel asistan. Tek sayfa, bağımlılıksız statik site (Cloudflare Worker + statik dosyalar). Uygulama verileri ve kullanıcı anahtarları tarayıcıda (localStorage) saklanır.

Canlı adres: https://jarvis-asistan-36yrmt.freebuff.site

## Özellikler

- **PWA:** `manifest.webmanifest`, `sw.js` service worker, PNG ikonlar (192 / 512 / maskable) ve apple-touch-icon. iPhone Safari'de Paylaş → Ana Ekrana Ekle ile tam ekran açılır, çevrimdışıyken de kabuk yüklenir. Üstte bir kez kapatılabilen kurulum ipucu.
- **Tema:** Gece Maçı, Terminal, Yılbaşı, Otomatik. Buzlu cam paneller, ince ışık kenarları ve arka plan ışıması.
- **Sohbet:** çoklu sohbet geçmişi, başlıklar, Pollinations ile ücretsiz anahtarsız sohbet veya NVIDIA API anahtarıyla NVIDIA modelleri. NVIDIA isteği aynı kaynaklı Worker proxy'sinden geçer; anahtar sunucuda saklanmaz. Sesli okuma (TTS) ve mikrofon (tarayıcı konuşma tanıma).
- **Bağlı uygulama özeti:** ilk sekmedeki tek dokunuşla Gmail'deki okunmamış sayısı ve son üç mail, bugünkü takvim etkinlikleri, GitHub depoları ve (erişim anahtarı girildiyse) bildirim/issue özetleri yenilenir. “maillerimi özetle”, “bugün ne var” ve “github durumum” sohbet istekleri bu veriyi modele bağlam olarak verir.
- **Komutlar:** görev ekle/listele/tamamla/sil/temizle, not al/listele, hatırlat, ara, tema değiştir, hesapla, hava durumu, pomodoro, saat/tarih, yeni sohbet.
- **Görevler, notlar, hatırlatmalar:** ekleme, işaretleme, silme; hatırlatmalar sayfa içi bildirim + tarayıcı bildirimi + ses.
- **Araçlar:** Pomodoro (25/5), güvenli hesap makinesi, birim çevirici (uzunluk, ağırlık, sıcaklık, veri, hız).
- **Gmail / Google Takvim:** Google Identity Services ile kendi hesabınla giriş (Ayarlar'a Google Client ID girilirse). Gmail: son mailler, arama, maili açma, okundu işaretleme. Takvim: bugünkü ve yaklaşan etkinlikler. Client ID yoksa yalnızca açıklama + bağlantılar; sahte veri gösterilmez.
- **GitHub:** Ayarlar'dan kullanıcı adı ve isteğe bağlı erişim anahtarı girilince depolar/son commit'ler; anahtar ile GitHub bildirimleri ve atandığın açık issue/PR'lar.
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
| `worker.js` | Cloudflare Worker: statik dosyalar + `/api/search`, `/api/health`, NVIDIA için `/api/ai` proxy'si |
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

## NVIDIA sohbeti

1. [build.nvidia.com](https://build.nvidia.com/)'dan `nvapi-` ile başlayan bir anahtar oluştur.
2. Jarvis → Ayarlar bölümüne anahtarı ve model adını gir. Güncel katalogdan gelen öneriler: `nvidia/nemotron-3.5-lightning-30b-a3b`, `nvidia/nemotron-3.5-bolt-e4b`, `nvidia/nemotron-3-ultra-550b-a55b`.
3. Anahtar `localStorage` içinde bu tarayıcıda kalır ve yalnızca sohbet isteğinde aynı kaynaklı `/api/ai` Worker proxy'sine gönderilir. Proxy isteği `integrate.api.nvidia.com`'a iletir, anahtarı kaydetmez. Seçilen model 410 döndürürse Jarvis sıradaki güncel modeli deneyip seçimi kaydeder.

## GitHub bağlantısı

Ayarlar'da GitHub kullanıcı adını kaydet. Herkese açık repo ve commit özeti anahtarsız gelir. Bildirimler ve atandığın issue/PR'lar için isteğe bağlı GitHub erişim anahtarını ekle; anahtar tarayıcı dışında saklanmaz.
