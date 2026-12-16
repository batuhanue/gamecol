# Design Engine 1.0

## Başlangıç denetimi

Karşılaştırma tabanı 913859e. Discovery Engine ve son marka kayıtları bu sürümde. 320, 360, 390, 430, 768, 1024, 1440 ve 1920 pikselde aynı yerel arşivle Keşfet, koleksiyon, özet, süre, deneyim ve kopya görünümleri kaydedildi.

- foundation.css düğme ve alan yüksekliğini belirliyor. globals.css yerel select için fazladan minimum yükseklik, collection.css iç boşluk ekliyor. Sıralama 62, arama 42, diğerleri 40 piksel. Dokunmatik 768'de sırasıyla 62, 46 ve 44.
- brands.ts oran ve izinleri, brand-icon.tsx çizimi yönetiyor. Görünür sınırlar yerine dosya ölçüleri kullanılıyor. Sayı hizası görsele bağlı.
- composition.css ve collection.css kapak oranları farklı. Aynı URL için keşfet ve envanterin hata yolları ayrı. Sahne yükleyici CSS sınıfını da yanlışlıkla resim URL listesine ekliyor.
- game-detail.tsx içindeki genel form 320 pikselde 7 piksel taşıyor. reference.css, composition.css ve globals.css genel bakış kolonlarını ayrı belirliyor. catalog-facts.tsx süreleri karşılaştırmayı okuyucuya bırakıyor.
- micro.css içinde envanter, süre, marka ve puan kuralları var. Eş bileşenin farklı yüzeylerdeki ölçüsü tek sahibine taşınmalı.

Tasarım değişiklikleri veritabanını, sağlayıcı anahtarlarını, Discovery raf politikalarını, navigasyonun sesini ya da tören kararlarını değiştirmemeli.
