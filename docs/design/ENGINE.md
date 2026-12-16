# Design Engine 1.0

## Başlangıç denetimi

Karşılaştırma tabanı 913859e. Discovery Engine ve son marka kayıtları bu sürümde. 320, 360, 390, 430, 768, 1024, 1440 ve 1920 pikselde aynı yerel arşivle Keşfet, koleksiyon, özet, süre, deneyim ve kopya görünümleri kaydedildi.

- foundation.css düğme ve alan yüksekliğini belirliyor. globals.css yerel select için fazladan minimum yükseklik, collection.css iç boşluk ekliyor. Sıralama 62, arama 42, diğerleri 40 piksel. Dokunmatik 768'de sırasıyla 62, 46 ve 44.
- brands.ts oran ve izinleri, brand-icon.tsx çizimi yönetiyor. Görünür sınırlar yerine dosya ölçüleri kullanılıyor. Sayı hizası görsele bağlı.
- composition.css ve collection.css kapak oranları farklı. Aynı URL için keşfet ve envanterin hata yolları ayrı. Sahne yükleyici CSS sınıfını da yanlışlıkla resim URL listesine ekliyor.
- game-detail.tsx içindeki genel form 320 pikselde 7 piksel taşıyor. reference.css, composition.css ve globals.css genel bakış kolonlarını ayrı belirliyor. catalog-facts.tsx süreleri karşılaştırmayı okuyucuya bırakıyor.
- micro.css içinde envanter, süre, marka ve puan kuralları var. Eş bileşenin farklı yüzeylerdeki ölçüsü tek sahibine taşınmalı.

Tasarım değişiklikleri veritabanını, sağlayıcı anahtarlarını, Discovery raf politikalarını, navigasyonun sesini ya da tören kararlarını değiştirmemeli.

## Bileşen sahipleri ve geçiş

- Kontrol, yazı rolleri ve odak foundation.css içinde kalır. Ekranlara özgü CSS yalnız yerleşimi ve gerçekten farklı durumları yönetir. Tablo gibi görünen formları genişletmeden önce salt okunur hali ve düzenleme eylemini tanımla.
- BrandIcon işaretleri Brand Asset Registry izinleriyle seçer. Vektörler kendi viewBox sınırlarını, raster işaretler BrandImage üzerinden ölçülen alfa sınırlarını kullanır. Filtre, seçici ve platform hücresi kendi sabit yuvasına sahiptir. Saydamlık ölçümü CORS izni yoksa kapatılır. Yazı ve dosya oranı korunur. Harici ödül kuruluşu logosu veya hayalî seri logosu ekleme.
- Poster geometrisini CoverArt ve --poster yönetir. [IGDB görsel boyutları](https://api-docs.igdb.com/#images) içinde cover_big 264 × 374 Fit sınırıdır. Kaynak oranını bu ölçüden türetme. Depodaki 13 örnek poster 300 × 450 boyutundadır. Görsel yüklendiğinde en fazla %3 kenar kaybını kabul et. Daha farklı oranlarda kaynak korunur ve arka kenarlar aynı resimle tamamlanır. Kullanıcının seçtiği kapak katalog kapağından önceliklidir. İçerikler özgün kapağı açar.
- Oyun detayında görsel, tanıtım, ekran görüntüleri, tahmini süre karşılaştırması, ilişkiler ve açılır künye bulunur. Karşılaştırma paydası en uzun tahmindir. Oynanmış yüzde yalnız kullanıcının kaydından gelir. Aynı seri ve benzer oyun rafları Discovery havuzundaki ve kullanıcının arşivindeki kimliği bilinen oyunlarla sınırlıdır. Yüklenmeyen ilişkiler bağlantı olarak kalır.
- Experience tek taslağı GameDetail ile paylaşır. İnceleme bağlantısından gelindiğinde editör ilk sırada açılır. Aksi halde önce kullanıcı puanı ve yolculuğu görünür. İlerleme sıfır olabilir. Oturumlar elle girilmiş süreye tekrar eklenmez. Arşivde hiçbir dönüşüm çalıştırma.

## Görsel kayıt

Sekiz genişlik × altı görünüm × iki sürüm. Chromium ile masaüstünde yükseklik 900, 768 altındaki genişliklerde 844. Keşfet rafı ve süreler ortalanarak çekildi. Aynı kontrollü kopya, not, tarih ve süre değerleri iki sürüme de verildi. Gerçek kullanıcının kayıtları kullanılmadı.

| CSS genişliği | Arama / sıralama / diğerleri önce | Sonra | Deneyimim yatay taşması |
|---|---|---|---|
| 320 | 46 / 44 / 44 | 44 / 44 / 44 | 7 → 0 |
| 360, 390, 430 | 46 / 44 / 44 | 44 / 44 / 44 | 0 |
| 768 dokunmatik | 46 / 62 / 44 | 44 / 44 / 44 | 0 |
| 1024, 1440, 1920 fare | 42 / 62 / 40 | 40 / 40 / 40 | 0 |

Belge ve açık oyun panellerinde 48 yeni karede yatay taşma saptanmadı. Raf ve sekmelerin kendi yatay kaydırması kasıtlıdır. Canlı katalog eksiksizliği, gerçek mobil tarayıcı araç çubuğu ve cihaz hızı bu ölçümden çıkarılamaz.
