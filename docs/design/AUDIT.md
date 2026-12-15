# Tasarım denetimi • 6956a00

14 Aralık 2026. Ana dal ve Preview kaynak ağaçları aynı. App Router yükleme sırası globals → reference → composition → collection → lighting. İlk iki dosyada farklı metin renkleri, globals ve reference içinde çakışan vitrin boyutları, son katmanda tekrar tanımlanan butonlar var. Mevcut optik motorun harita önbelleği, iki yaylı gösterge ve hareket azaltma desteği korunacak.

|Düzey|Bulgu|Kabul ölçütü|
|---|---|---|
|P1|1440 pikselde Podyum üst navigasyonu kaldırıp kenar çubuğuna geçiyor. Logo x=64'ten 10'a kayıyor. Mobil sıra da farklı.|Aynı sıra, aynı koordinatlar, aynı etkin sekme ve aynı DOM düğümü|
|P1|390×844 vitrini 506, 1440×900 vitrini 567 px. Raf gölgeleri ve cam kenarları kapaklarla yarışıyor.|İlk rafı göster, yalnız gezinmede kırılma kullan|
|P1|İlk koleksiyon kartı 390'da y=420, 1440'ta y=513. İstatistikler üzerinde ikinci lens oluşturuluyor.|Kopya ve puan eylemlerini koruyup ilk kartı yukarı taşı|
|P1|İlk kategori 1440'ta y=791, 768'de y=1090. Aday olmadan puanlama formu açılabiliyor.|Kategori ızgarasını sahnenin altına taşı, önce aday iste|
|P1|İnceleme düzenleme düğmesi genel bakışı açıyor. Kapak, metinden fazla yer alıyor.|Doğrudan yazma sekmesi ve sakin okuma alanı|
|P2|Yıldız ve kenar ışıkları tekrarlanıyor. Tema bağımsız yazı tipi yok.|Sistem yazısı ve semantik malzeme|

Bu ilk geçişte doğrulanmış P0 yok. Etkileşim ve kontrast için son denetim gereklidir. 8 genişlik, 64 yerel Chromium karesi. Aynı makinede üretim derlemesini 127.0.0.1:3210 üzerinde çalıştırıp `node --import tsx scripts/design-audit.cjs ../basis chromium 390 1440 320 430 768 1024 1280 1920` kullan. Komut yalnız yerel sunucuya gider, dış istekler engellenir ve her genişlikte yeni bir deneme arşivi açar.

## Duyusal ve görsel cila

15 Aralık 2026. Aynı komut 390 ve 1440 genişlikte, aynı demo verisiyle önce ve sonra çalıştırıldı; ayrıca Hızlı ekle, platform seçici, kopya, puan ve ayarlar kareleri alındı. Taşma ve ilk içerik konumları değişmedi. Ortanca bağıl parlaklık okuma sayfalarında yaklaşık 1,5, vitrinde 1,6–1,9 kat arttı; Podyum 1,03 kat. Metin kutularının arkası yazı gizlenerek ölçüldü: en düşük değer Podyum sayacında 4,99:1 (önce 4,84:1), vitrin açıklamasında 5,88:1. Çözülen P2 bulguları: arama alanında çift odak halkası, ayar kartlarında kayık hiza, puan değerinde nokta ondalık, lens ve gezinmede çift kenar. P0/P1 yok. Gerçek cihazda görüntü ve ses denemesi yapılmadı.

## Fine Craft performans ölçümü

15 Aralık 2026. Kaynak df47300 (önce, 3211) ile Paket E (sonra, 3210) üretim derlemeleri, headless Chromium, yazılımsal raster ve 60 Hz rAF. Her hareket 5 ayrı sayfada tekrarlandı. Kare aralığı rAF'tan, süreler CDP `Performance.getMetrics` farkından ölçüldü. Sonuçlar yalnız göreli kanıttır. Gerçek cihaz, GPU ve 120 Hz ölçülmedi.

|Hareket|Önce p50/p95 kare|Sonra p50/p95 kare|Önce layout/stil/betik ms|Sonra layout/stil/betik ms|Not|
|---|---|---|---|---|---|
|Masaüstü gezinme|16,7/33,3|16,7/33,4|2,3/6,7/17,9|7,7/6,5/23,7|Lens artık gerçek genişlikle çiziliyor: geçiş başına yaklaşık 40 layout, kare başına ~0,12 ms. Ölçek bozulması kalktı.|
|Mobil gezinme|16,7/16,7|16,7/16,8|1,7/6,6/17,1|8,2/7,2/20,4|20 geçişte bir 79 ms uzun görev, görünüm çiziminden.|
|Masaüstü panel açılış|16,8/116,7|33,4/133,3|4,1/10,1/37,3|5,0/13,2/43,4|İki sürümde de ~10 fps: büyük panelin yazılımsal birleştirmesi.|
|Masaüstü panel kapanış|16,7/16,7|16,7/83,3|0,4/4,6/10,1|2,0/13,8/20,9|Önce animasyonsuzdu. Çıkışın 2–3 karesi 83–100 ms. Uzun görev yok.|
|Mobil sayfa kapanış|16,7/16,8|16,7/33,3|0,2/3,0/8,6|2,7/8,5/19,1|300 ms çıkış 30–60 fps.|
|Masaüstü puan sürükleme|66,8/100,1|83,3/100,1|19,2/2,8/64,6|19,2/16,9/64,0|Basıştan ilk kareye 80 → 13 ms. `--p` adımı başına ~0,45 ms stil.|

Bulanıklık kaldırılarak tekrarlanan ölçümde açılış, kapanış ve sürükleme değerleri değişmedi. Maliyet backdrop-filter değil, büyük katmanın yazılımsal birleştirmesidir. Gezinme vuruşu ses saatinde kalır; kare düşen sahnede lens bir iki kare geriden gelir. Gerçek cihazda kapanış takılırsa ilk çare masaüstü panel çıkışını yalnız opaklığa indirmek, ikincisi çıkışı kaldırmaktır. Puan sürüklemesinde her adım tüm ayrıntıyı yeniden çiziyor. Bu önceden de böyleydi ve bu turda değiştirilmedi.

Durum matrisi `/dev/foundation` içindedir: düğme, simge düğmesi, anahtar, puan kaydırıcısı ve sekmeler veri durumlarında yan yana durur; hover, odak ve basış kareleri `[data-cell]` üzerinde zorlanır.
