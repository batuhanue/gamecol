# Gamecol — ürün ve tasarım kararı

Araştırma: 11 Aralık 2026. Hedef: telefonda hızlı kaydetmek, tablette rahat keşfetmek, masaüstünde koleksiyonu yönetmek. Temel dil Türkçe. İlk sürüm tek kişisel hesap; çok kullanıcılı sosyal ağ değildir.

## Referansların ortak yönü

Gönderilen PS5 ve Xbox görsellerinde seçili oyunun dünyası büyük bir arka plan olarak kullanılıyor. Apple TV örneğinde geniş vitrin ve yatay içerik sıraları var. Mobil örneklerde afiş, kısa eylem ve alt gezinme öne çıkıyor. Gamecol bunları 4 ana alana indiriyor; mağaza reklamları, sosyal bildirimler ve anlamsız sayaçlarla ekranı doldurmuyor.

| Ürün       | Gözlenen yaklaşım                                                     | Gamecol için karar                                                                     |
| ---------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Stash      | Durum/backlog takibi, istek listesi, değerlendirme, Steam içe aktarma | Temel durum takibini koru; sahipliği durumdan ayır; kişisel sergilemeyi öne al         |
| Backloggd  | Oyun günlüğü, inceleme, puan, listeler, farklı oynama kayıtları       | İnceleme ve sıralama ayrı kavramlar; sonraki fazda çoklu oynanış kayıtları             |
| Playnite   | PC kütüphanelerini birleştirme, tema, tam ekran/kumanda, yerel kayıt  | Çoklu cihaz web deneyimi; ilk sürüm oyun başlatıcısı veya otomatik oynama sayacı değil |
| PS5 / Xbox | Seçili oyunla değişen sahne, hızlı oyun erişimi                       | Dinamik ortam, belirgin odak, hızlı koleksiyon eylemi                                  |
| Apple TV   | İçeriği öne çıkaran vitrin ve yatay raflar                            | Keşfet sayfasında sinematik başlık ve içerik rafları                                   |

Bunlar güncel ürün özellikleri ve gönderilen görseller üzerinden tasarım değerlendirmesidir; kullanıcı testi yapılmış rakip performans ölçümü değildir.

## Liquid Glass yorumu

Apple'ın WWDC25 anlatımında lensing, kenar ışığı, yansıma, etkileşim hareketi ve bağlama uyum bir arada. Apple camı ağırlıkla kontrol/gezinme katmanında öneriyor; içerik üzerinde kat kat cam kullanmaktan kaçınıyor. Kullanıcının tüm bileşenlerde ortak cam dili isteğini şu şekilde yorumladık:

- Gezinme, düğme, panel ve çiplerde geçirgen, ince ışıklı kenarlar.
- Afişlerde kapak netliğini koruyan parlak cam yüzeyi ve çerçeve; afişi bulanıklaştırmama.
- CSS backdrop blur/saturation, inset aydınlatma, iki yönlü ince highlight ve gölge.
- Küçük gezinme/eylem yüzeylerinde SVG displacement ile optik kenar katmanı. Bu, Apple'ın gerçek zamanlı fiziksel lens simülasyonu değildir. Büyük alanlara her kare displacement uygulanmaz.
- Birincil eylemde okunabilir açık mint cam; ikincil eylemde renksiz cam.
- Hareket 150–500 ms; uzun arka plan hareketi yalnızca Aurora'da. Reduced motion ve transparency seçenekleri.
- Mobilde cam sayısı ve efekt alanı kontrollü. Bir oyun afişine dokunmak ayrıntıyı açar; desktop hover arka planı değiştirir. Otomatik video oynatılmaz.

## Bilgi mimarisi

| Alan         | Birincil görev                       | İkincil görev                                       |
| ------------ | ------------------------------------ | --------------------------------------------------- |
| Keşfet       | Bir oyunun dünyasına girmek          | Kataloğu aramak, rafa eklemek                       |
| Koleksiyon   | Sahip olunan/oynanan oyunları görmek | Durum, platform, format, favori, filtre ve sıralama |
| Podyum       | Kendi sıralamanı oluşturmak          | 0–10 puan ve özel isimli kişisel ödüller            |
| Günlük       | Kendi incelemelerini okumak          | Spoiler gizleme, düzenleme                          |
| Oyun dosyası | Oyun bilgisi ve kişisel kayıt        | Platform, süre, inceleme, fiziksel tamlık           |
| Ayarlar      | Görünüm ve veri kontrolü             | Yedekleme, hesap, bulut senkronizasyonu             |

Podyum puanı, dışarıdaki topluluk puanına bağlı değildir. Elle sıralama da puandan bağımsızdır: aynı puandaki iki oyuna farklı yer verebilirsin. Ödüller yıl ve kategori adıyla kişiseldir.

## Responsive düzen

- 320–699 px: dört bölümlü yüzen alt gezinme; 3 sütun (çok dar telefonda 2) koleksiyon; dokunulabilir modal/sheet.
- 700–959 px: üst gezinme, 4 sütun koleksiyon, genişletilmiş içerik alanı.
- 960–1199 px: 5 sütun, iki kolon ayrıntı.
- 1200+ px: 6 sütun, geniş sinematik vitrin; maksimum içerik genişliği 1600 px.

## Yol haritası ve kabul ölçütleri

### Faz 1 — çalışan temel (bu sürüm)

Keşfet, koleksiyon CRUD, Podyum, günlük, üç atmosfer, JSON yedek, fiziksel içerik takibi, local persistence, güvenli API altyapısı. Kabul: kayıt yeniden yüklemede korunur; filtreler gerçek durumu etkiler; puan/sıra/ödül bağımsızdır; 390/820/1440 genişlikte yatay taşma olmaz.

### Faz 2 — canlı hesap ve katalog bağlantıları

Vercel projesi + Neon veritabanı kurulumu; migration; hesap hash/session anahtarı; IGDB Twitch client bilgileri. Kabul: iki cihazda aynı koleksiyon, 409 sürüm çakışmasında sessiz veri ezilmemesi, IGDB canlı arama/kapak/ekran görüntüsü, anahtarların istemci paketinde bulunmaması. Kod hazır; dış hizmet bilgileri ve canlı doğrulama gerekli.

### Faz 3 — koleksiyoner derinliği

Aynı oyunun birden çok fiziksel/dijital kopyası, baskı/bölge/barkod, kopya fotoğrafları, ödünç takibi, özel raflar. Stash dışa aktarımı örneği incelendikten sonra eşleme ve içe aktarma; format bilinmeden uyumluluk iddiası yok.

### Faz 4 — içerik ve deneyim

Oynama oturumları, yıl özeti, spoiler tercihi, favorilerden açıklanabilir öneriler, yayın takipleri, isteğe bağlı Steam içe aktarma, paylaşılabilir ödül kartları. Gerekli izinler ve veri kaynakları doğrulanmalı.

### Faz 5 — gelişmiş etkileşim

Gamepad gezinmesi, sanallaştırılmış büyük raflar, düşük güçlü cihaz profil testi, gerçek iOS Safari/Android/masaüstü cihaz matrisi, optik shader prototipi için performans bütçesi. Sosyal hesaplar ve çok kullanıcılı erişim ayrı ürün kararıdır.

## Kaynaklar

- Apple WWDC25, Meet Liquid Glass: https://developer.apple.com/videos/play/wwdc2025/219/
- Apple HIG materials: https://developer.apple.com/design/human-interface-guidelines/materials
- Stash ürün açıklaması: https://apps.apple.com/us/app/stash-video-games-tracker/id1479450797
- Backloggd: https://backloggd.com/about
- Playnite: https://www.playnite.link/
- IGDB API: https://api-docs.igdb.com/
- Vercel Postgres: https://vercel.com/docs/postgres
- Vercel Marketplace storage: https://vercel.com/docs/marketplace-storage
- Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Neon driver: https://neon.com/docs/serverless/serverless-driver
