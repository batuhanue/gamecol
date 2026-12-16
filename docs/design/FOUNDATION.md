# Sistem ve bileşen sözleşmesi

Ölçülerin kaynağı src/app/foundation.css. Bunlar Ludex kararlarıdır. Kök yazı boyutunu sabitleme. Metin rolleri rem, sayfa başlığı 26–32, bölüm 20–22, metin 15–16, ikincil bilgi 12–13 piksel karşılığı. Büyük başlıklarda hafif negatif harf aralığı, uzun metinde 1,55 satır oranı. Sistem yazısı kullan. Optik logonun mürekkep alanını kontrol et.

4 tabanlı boşluklar 4, 8, 12, 16, 20, 24, 32, 40, 48. Dar düzen 4 kolon ve 16 kenar, 768'den itibaren 8 ve 24, 1120'den itibaren 12 ve 24–40. İçerik sınırı 1600. Kapak 2:3, köşe 12. Alan 8, panel 16, diyalog 24. İç yarıçapı boşluk kadar azalt. Yoğunluk değiştiğinde hedef boylarını koru. Kontrollerde ince işaretçide 40, dar veya dokunmatik düzende 44 hedefle.

|Parça ve işi|Yapı ve davranış|Kaçın|
|---|---|---|
|Ana gezinme|FluidNav, optik taban ve lens, gerçek düğmeler, aria-current, etiketli mobil ikonlar. İki yay hedefe ayrı yaklaşır.|Sayfa bazında yeniden kurma, yerel filtreyi ana sekmeye dönüştürme|
|İşlem|button ve icon-button, çağrı yazısı, başta ikon, birincil açık, ikincil yapısal, üçüncül metin, yıkıcı uyarı, törensel altın. Simgeye ad ver.|Sıradan işlemi ödül gibi sunma|
|Yerel seçim|segments içinde aria-pressed düğmeleri veya tab-line içinde sekmeler. Okunur seçili durum ve odak.|Sadece renkle ayrım|
|Giriş|field ve etiketli input, select, checkbox veya range. Mat yüzey, klavye, değer ve açıklama. Dar düzende satır kır.|Placeholder ile etiket ikamesi|
|Oyun ve liste|Kapak, kısa başlık, sahiplik ve puan. Özet satırı ayrı eylemler içerir. Başlık ve ilgili işlem section-heading içinde.|İç içe düğme, kapak üstüne mercek|
|Diyalog|Dialog ve yerleşik showModal, ad, Escape, kapat, tek kaydırma ve odak iadesi. Mobilde ekran, genişte sınırlı panel.|Arka planın kayması|
|İçerik|Yazılar mat, istatistikler yapısal. Durum rozetleri ikincil. Kristal kupa ve burgonya anı kartı yalnız ödüllerde.|Kalıcı arka plan bulanıklığı|

Basış, hover, klavye odağı, seçili ve devre dışı durumları ortak tut. Beklerken ilgili işlemi belirt, başarıyı sunucu onayından sonra göster, hatada düzeltme veya yeniden deneme sun. Kaydetmeyi animasyona bağlama. Semantik CSS sınıflarını ve yerleşik kontrolleri kullan. Kararlı bağımsız ihtiyaç olmadan yeni React sarmalayıcısı veya token ekleme.

Örnek sayfa /dev/foundation, optik ölçüm /dev/optical-lab. İkisi de Vercel Production ortamında kapalıdır.

## Design Engine 1.0

Başlığın ve ana işlemin ardından bölüm başlığı gelir. Destek bilgileri için --support, gerektiğinde açılan açıklama için --context kullan. Etiketle değer arasına --pair, aynı gruptaki satırlara --group, bağımsız bölümlere --section-space ver. Kontrol iç boşluğu, ikon ve aralık foundation.css içinde belirlenir. --hit dış kutunun asgari ölçüsüdür. İçindeki yerel alan bu ölçüye bir daha kenar ve boşluk eklemez. Kapak çerçevesi tüm raflarda --poster değerini izler.
