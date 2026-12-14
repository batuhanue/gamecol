# Ludex • Foundation 1.0 kabul incelemesi

14 Aralık 2026 · [Önizleme](https://gamecol-git-feature-ludex-revision-1-1-batu-d0f9.vercel.app/) · [Bileşen örneği](https://gamecol-git-feature-ludex-revision-1-1-batu-d0f9.vercel.app/dev/foundation)

Tasarım karşılaştırmasının başlangıcı 6956a00. P0–P7, 9 numaralı PR ile 0687955 olarak ana dala alınmış durumda. Bu raporun bulunduğu P8, feature/ludex-revision-1-1 dalında. Yeni bir Production yayını veya migration yapılmadı. Önizleme ve kurulum notları [ilerleme kaydında](../PROGRESS.md).

## Önce ve sonra

Aynı yerel arşiv ve aynı oyunlarla başlatılan iki üretim derlemesinin Chromium ölçümleri. Vitrin ve liste satırı yüksekliği, diğer dört sütunda ilk ilgili öğenin üst kenarının ekrana uzaklığı verilir. Birim CSS pikselidir. İlk raf bu arşivde Devam Et rafıdır. Boş hesapta farklı raflar görünür.

| Ekran | Vitrin | İlk raf | İlk kapak | Liste satırı | İlk inceleme | İlk kategori |
|---|---|---|---|---|---|---|
| 320 × 700 | 456 → 344 | 525 → 396 | 420 → 339 | 110 → 94 | 200 → 182 | 907 → 553 |
| 390 × 844 | 506 → 414 | 575 → 466 | 420 → 295 | 110 → 73 | 206 → 144 | 903 → 544 |
| 430 × 932 | 555 → 420 | 624 → 472 | 420 → 295 | 110 → 73 | 159 → 144 | 935 → 565 |
| 768 × 1024 | 645 → 532 | 726 → 584 | 510 → 350 | 102 → 73 | 291 → 156 | 1090 → 563 |
| 1024 × 768 | 500 → 399 | 581 → 447 | 473 → 282 | 102 → 73 | 306 → 152 | 1102 → 488 |
| 1280 × 800 | 504 → 416 | 590 → 464 | 490 → 298 | 110 → 73 | 306 → 156 | 793 → 492 |
| 1440 × 900 | 567 → 468 | 655 → 516 | 513 → 298 | 110 → 73 | 306 → 156 | 791 → 524 |
| 1920 × 1080 | 660 → 562 | 748 → 610 | 540 → 298 | 110 → 73 | 306 → 156 | 827 → 581 |

[AUDIT](AUDIT.md) içindeki komutu her iki sürüm için ayrı çıktı dizinleriyle uygula. İlk sürümde de aynı denetim betiğini kullan. Uygulama ekranlarındaki kontrollü örnek içerik yalnız yerel karşılaştırmaya aittir. Üretimdeki arşive bağlanılmadı. HTML karşılaştırması, 390 ve 1440 genişliklerinde 14'er, diğerlerinde 6'şar çift içerir.

## Aşama ve kanıt

| Paket | Revizyon | Karar ve denetim |
|---|---|---|
| P0 | c9da9ee | Kaynak sürümleri sabitlendi. 64 başlangıç karesi ve çelişen stil sahipleri kaydedildi. |
| P1 | 114e2d1 | Ölçüler, yazı rolleri, alanlar ve erişilebilir durumlar foundation.css içinde. Genel düğme tekrarları azaltıldı. |
| P2 | 6f1f306 | Gezinme sırası dört ana ekranda aynı. Ayrı Podyum menüsü kaldırıldı. shell.spec, 390 ve 1440 genişliklerinde aynı DOM düğümünü ve koordinatlarını sınar. |
| P3 | f2aae1f | Tek vitrin, erken görünen yatay raf, kapak başına optik işlem yok. discovery.spec kaydırmayı ve eksik görseli denetler. |
| P4 | 0a21181 | Arşiv vitrini ve ikinci mercek kaldırıldı. Kopya, durum ve puan erişimi korunuyor. Detayda tek kaydırma alanı ve geri dönüş var. |
| P5 | 91e7b6c | Kupa ve seçim ayrıldı. İlk beş kategori, Tümü ile genişler. Aday yokken puanlama yerine aday seçimi gösterilir. |
| P6 | d4dd154 | İnceleme için kısa başlık, sınırlı satır uzunluğu ve doğrudan düzenleme. reviews.spec kayıtlı metnin editöre taşınmasını denetler. |
| P7 | cca125d | lighting.css kaldırıldı. Denetimler iki yay, hızlı yön değiştirme, opak görünüm ve azaltılmış hareketi kapsar. |
| P8 | Bu dosyanın eklendiği commit | Opak filtre sırası ve harita temizliği, büyütmede işaretçi hizası, 320 px sekme kırılması, boş arşivde gereksiz sayaçlar, kişisel kapak ve uzun ad testi. |

## Ekran değerlendirmesi

Puanlar iç tasarım incelemesidir. Kullanıcı onayı ve erişilebilirlik incelemesi ayrıca gereklidir. Sütunlar soldan sağa işlevsel netlik, görsel hiyerarşi, kompaktlık, bileşen tutarlılığı, erişim, uyum, materyal, tipografi, hareket ve sanat yönetimidir.

| Ekran | İş 15 | Hiy. 15 | Yer 15 | Bil. 10 | Er. 10 | Uy. 10 | Mat. 8 | Tip. 7 | Har. 5 | San. 5 | /100 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Keşfet | 14 | 14 | 14 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 89 |
| Koleksiyon ızgara | 14 | 14 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 88 |
| Koleksiyon liste | 14 | 13 | 14 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 88 |
| Detay | 14 | 13 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 87 |
| İncelemeler | 14 | 14 | 14 | 9 | 8 | 9 | 7 | 6 | 4 | 3 | 88 |
| Podyum | 14 | 14 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 5 | 89 |
| Aday ve karar | 14 | 13 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 87 |
| Kazanan | 14 | 14 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 5 | 89 |
| Best for Me | 14 | 14 | 13 | 9 | 8 | 9 | 7 | 6 | 4 | 4 | 88 |

### Gerekçeler ve sınırlar

- İşlev ve hiyerarşi. 01 ve 02'de ilk raf vitrinle aynı ekranda. 03 ve 04'te sahiplik, puan ve platform kopya işlemlerine yakın. 05 ve 06'da yüksek içerik yoğunluğuna karşı tek kaydırma alanı ve sabit geri yolu var. 07 ve 14 metin ile ilk inceleme eylemini öne alıyor.
- Yerleşim. Yukarıdaki ölçüler karşılaştırma kanıtıdır. 320'de arama tam satır, kontroller ikinci satır, platformlar yatay kayar. Standart mobilde liste satırı 37 px kısalıyor. Uzun adlar hâlâ ikinci satırı kullanabilir.
- Bileşen tutarlılığı. Dört bölüm tek kabuğu kullanır. Diyaloglar içerik açtığında arka kabuk tıklanamaz. 08'de sahne, 09 ve 10'da form, 11'de kazanan öndedir. 12'de kişisel seçim sabit kupayla ayrılır. 13 ve 14'te boş sayaçların yerini ilk işlem alır.
- Erişim. 320×700'de yüzde 150 kök yazı boyutu, azaltılmış hareket, opak görünüm, klavyeyle sekme değiştirme, diyalog odağı ve Escape sınandı. Ana metin, ikincil metin ve altın rengi panel üzerinde 15,33, 8,96 ve 11,35 kat kontrast verir. Burgonyada bunlar 14,19, 8,30 ve 10,50. Bunlar sabit renk hesabıdır. Tüm fotoğraflar, ekran okuyucular ve yüksek kontrast temaları ayrı denetim gerektirir.
- Uyum. Son derlemede Chromium 141.0.7390.37 ile 64, Firefox 142.0.1 ile 48, WebKit 26.0 ile 48 kare. Sekiz boyutta belge, açık diyalog ve gezinmede yatay taşma ölçülmedi. Yatay içerik rafları kasten kaydırılabilir. İlave CSS zoom denemesinde ilk sürümde 768 px'de Podyum göstergesi 169 px taşmıştı. Yerel koordinatlara geçiş sonrası yüzde 120, 125, 150 testinde düğme ve mercek arasındaki fark 2 px altında. Tarayıcının kendi yakınlaştırma menüsü ve gerçek iPhone Safari bu testin dışında.
- Materyal. Optik test ızgarasında Chromium SVG kırılmasında piksel farkı ölçüldü. Firefox ve WebKit için CSS alternatifi öngörülüyor. Opak tercihte filtre kapalı ve harita bağlantısı yok. Büyük bir arşivde kapak başına mercek hesaplanmıyor.
- Tipografi. Sistem yazısı ve ortak başlık rolleri, 07'de sınırlandırılmış satır uzunluğu. 320'de uzun başlıkla manuel kapak ve kopya eylemi erişilebilir. İşletim sistemi yazı metrikleri değişebilir.
- Hareket. Hızlı sekme ve yön değişimi, geri dönüşte odak ve kaydırma, arka plan yüklenemediğinde kapak kullanımı ve dokunma olayları sınandı. Yerel 390×844 Chromium ölçümü aşağıda. Kaydırma sırasında hâlâ uzun kare oluşabiliyor.
- Sanat. 01'de geniş oyun görseli, 05'te oyuna özgü atmosfer, 08 ve 11'de kristal kupa, 12'de burgonya kullanıldı. İncelemelerde görsel vurgu sınırlı. Düşük çözünürlüklü veya portre kaynakların kadrajı ve nihai kupa modelleri hâlâ görsel inceleme gerektiriyor.

### Teknik kanıt

180 kayıtlı kontrollü koleksiyon, üç geçiş, geçiş başına 70 kaydırma karesi. Aynı ortamda scripts/bench-collection.cjs ile sıralı ölçüm. İlk iki animasyon karesine kadar geçen süre tam boyama süresini göstermez. Önceki üretim derlemesi webpack, P8 Turbopack kullandı. Üç örnek nedensel hız kazanımı veya cihaz garantisi sağlamaz.

| Ölçüm | 6956a00 | P8 |
|---|---|---|
| İlk iki kareye kadar ms | 79 / 25 / 26 | 41 / 17 / 26 |
| Kaydırma medyanı ms | 17 / 17 / 17 | 17 / 17 / 17 |
| Kaydırma p95 ms | 33 / 17 / 17 | 33 / 17 / 17 |
| 25 ms üstü kare | 5 / 1 / 0 | 4 / 1 / 1 |
| Yeni optik harita | 1 / 0 / 0 | 0 / 0 / 0 |

Next üretim derlemesi, TypeScript, değişen kaynak dosyalarında Prettier, 27/27 Node testi ve 30/30 Chromium Playwright testi geçti. Ayrı lint komutu yok. Testler yerel PostgreSQL motorunu, bulut hata ve taslak senaryolarını, yetkisiz isteklerin reddini, katalog sağlayıcısının kullanıcı etiketlerinde görünmemesini, aramayı, puanları, filtreleri, kişisel kapakları ve ödülleri kapsıyor. Bulut senaryolarında kontrollü yanıtlar kullanıldı. Bu aşamada gerçek Google hesabıyla giriş ve cihazlar arası Neon yazma testi yapılmadı.

Önizlemede gerçek telefonun klavye açılışı, adres çubuğu yüksekliği, geri hareketi, sistem yazı boyutu ve uzun kaydırma denenmeli. Görsel onaydan sonra yayın kararı verilir.
