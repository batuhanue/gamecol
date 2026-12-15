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
