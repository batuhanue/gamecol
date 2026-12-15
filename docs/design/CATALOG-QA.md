# Ludex katalog ve envanter denetimi

15 Aralık 2026 · feature/ludex-revision-1-1 · [Önizleme](https://gamecol-git-feature-ludex-revision-1-1-batu-d0f9.vercel.app/)

## Önce ve sonra

| Paket | Önce | Yeni davranış |
| --- | --- | --- |
| A | İlk platform sahiplik sanılabiliyordu | Takip sıfır kopyayla başlar. Eski belirsiz değerleri kullanıcı doğrular. |
| B | Özet ve tam künye ayrımı eksikti | Çıkış, bölge, süre, puan ve baskılar istek üzerine alınır. Eksik bilgi boş kalır. |
| C | Giriş noktasına göre ekleme farklıydı | Kart, arama ve detay aynı onay adımına gider. İptal kayıt oluşturmaz. |
| D | Kopya yönetimi formla açılıyordu | Önce envanter gösterilir. Kişisel deneyim, oyun bilgileri ve kopyalar ayrı düzenlenir. |
| E | Toplu künye değişiminin etkisi görülemiyordu | Karşılaştırma yazmaz. Uygulama öncesi dışa aktarım başlar. Arşiv değiştiyse yeniden karşılaştırmak gerekir. |

## Denetim

Ayarlar → Koleksiyon → Katalog denetimi altında eski kayıtları incele. Oyun detayında Kopyam üzerinden gerçek baskıyı ve platformu doğrula. Oyunun çalıştığı cihaz ile satın alınan platform farklı olabilir. Bulut modunda Künyeleri karşılaştır ile değişiklikleri gözden geçir. Kaydı uyguladıktan sonra bulut onayını kontrol et. Tarayıcının yedeği gerçekten indirdiğini ayrıca doğrula.

[Resmî katalog şeması](https://api-docs.igdb.com/) kapsamında [çıkış](https://api-docs.igdb.com/#release-date), [süre](https://api-docs.igdb.com/#game-time-to-beat) ve [baskı](https://api-docs.igdb.com/#game-version) bilgileri ayrı değerlendirilir. Sürüm özellikleri ve değerleri baskılar arasındaki farkları anlatır. Kopya varlığına kanıt sayılmaz. Doğrudan üst oyun bağlantısı ikinci eşleştirme yoludur. Tekil dış inceleme metinleri için belgelenmiş erişim doğrulanamadı. Sayfa kazıma yapılmaz. Oyuncu ve eleştirmen özetleri, kişisel puan ve topluluk yazıları ayrı kalır.

Tam detay önbelleği bir saat, kısmi sonuç bir dakika. İstek aralığı ve eşzamanlılık sınırı sunucu örneği başınadır. Birden fazla örnekte sağlayıcının toplam kotası ayrıca izlenmelidir. Kaynak güncelleme zamanı, alınma zamanı ve sağlanan sağlama toplamı yenileme denetiminde kullanılabilir.

## Veri bütünlüğü ve geri dönüş

Production anlık görüntüsü ve Preview için ayrı yedek dal alındı. Mevcut 005 yapısındaki kullanıcıya ait metadata ve kopya ayrıntıları kullanılır. Bu paket yeni SQL migration gerektirmez. Eski belirsiz sahiplik unverifiedOwnership ile ayrılır. Kutu içeriğinde dört durum için details.itemStates esas alınır. Eski present alanı tek başına bilinmeyen ile eksik durumlarını ayıramaz.

### Mükerrer kayıt için kontrollü işlem

1. Otomatik birleştirme yapma. Dış kimlik çakışırsa içe aktarımı durdur. Kullanıcıya ait sürümlü JSON yedeğini doğrula ve Neon anlık görüntüsünden ayrı bir dal aç.
2. Sağlayıcı ve harici kimliği, üst oyun ilişkisini, baskıyı, çıkışı ve platformu kontrol et. Benzer başlık, remake veya remaster ilişkisi tek başına yeterli değildir. Kullanıcı hangi kaydın korunacağını onaylamalı.
3. Önce yazmadan fark raporu çıkar. Kopyaları benzersiz kimlikleriyle koru. Aynı baskıdan iki fiziksel ürün olabilir. Çelişen inceleme, puan, favori, sıralama, görsel tercih ve geçmiş için kullanıcı kararını kaydet.
4. Ayrı dalda tek transaction içinde yalnız ilgili kullanıcının sürümünü kilitle ve beklenen sürümü denetle. Oyun bağlantılarını, oynama geçmişini, adayları, değerlendirmeleri, kazananları ve Best for Me geçmişini birlikte taşı. Benzersizlik ihlalinde geri al.
5. Kopya sayılarını, kişisel alanları, yıllık ödülleri ve tek aktif seçimi yedekle karşılaştır. İki oturumdan tekrar oku. Üretim için ayrıca onay al. Kaynak sürüm değiştiyse işlemi yeniden planla. Geri dönüşte yedeği ayrı dalda açıp sonraki değişikliklerle uzlaştır. Canlı verinin üzerine eski görüntüyü doğrudan yazma.

## Test kapsamı

- Vercel Preview örnekleminde 16 gerçek oyun künyesi, 12 süre verisi ve 8 oyunda 27 baskı doğrulandı. Geçici toplu sorgu kaldırıldı.
- Ayrı kontrollü 18 oyunla normalizasyon, PGlite üzerinde PostgreSQL kaydı ve okuma, arayüz ve sahiplik kontrolleri yapıldı. Özel hesaplara canlı yazma yapılmadı.
- Node 32/32, Chromium 35/35, tür kontrolü, üretim derlemesi ve değişen dosyaların Prettier kontrolü geçti.
- 320, 390, 768 ve 1440 pikselde 16 eski ve 32 yeni görüntü karşılaştırma dosyasına alındı. Yeni akışlarda önceki ortak giriş ekranı kullanıldı. Chromium görünüm alanları kullanıldı. Gerçek telefon, Safari ve Firefox bu turda ölçülmedi.
