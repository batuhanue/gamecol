# Marka varlık kaydı

Ludex'in kendi tasarım otoritesi geçerlidir. Marka görselleri tanımayı hızlandırır, sanat eserleriyle yarışmaz. Bu belge denetimi, kaynak politikasını ve kullanım kurallarını tutar.

## Paket A · Denetim (15 Aralık 2026, main a547358)

|Alan|Bugün|Veri|
|---|---|---|
|Platform seçici (Hızlı ekle, kopya)|Yalnız ad|IGDB platform kimliği var (`platformInfo[].id`, `copy.platformId`)|
|Koleksiyon platform süzgeci|Gamepad2 veya Monitor, ad|Demo kayıtlarında yalnız ad|
|Kopyalarım|Ad ve sahiplik metni|Platform kimliği ve sahiplik türü ayrı alanlar|
|Künye: geliştirici, yayıncı|Gamepad2 / BookOpen ve virgüllü ad|IGDB şirket kimliği ve logosu sorgulanmıyor|
|Bağlantılar|Ana makine adı metni|IGDB `websites.url`; tür sorgulanmıyor|
|Podyum|Ludex kupaları|Harici ödül verisi yok, eklenmeyecek|

Bulgu: her platform aynı jenerik simgeyle ya da düz metinle görünüyor; Xbox One ile Xbox Series X|S yalnız metinle ayrılıyor. Marka verisi sorgulanmadığı için IGDB'nin sunduğu platform ve şirket logoları hiç kullanılmıyor.

## Kaynak ve izin durumu

|Kaynak|Ne sağlar|Durum|Kural|
|---|---|---|---|
|IGDB `platforms.platform_logo`, `companies.logo`|Platform ve şirket logosu (image_id, boyut, saydamlık)|`api`: yetkili API|images.igdb.com'dan sunulur, yeniden barındırılmaz, IGDB atfı korunur. Marka hakkı sahibindedir; Ludex ortaklık iddia etmez.|
|IGDB `websites.url`|Oyunun doğrulanmış bağlantıları|Veri|Mağaza yalnız bağlantı varsa gösterilir. Platformdan mağaza çıkarılmaz.|
|SteamGridDB|Oyun sanatı ve oyun logoları|Marka için kullanılmaz|Platform, mağaza ve şirket logosu kaynağı değildir.|
|Simple Icons 16.41.0 / 11.15.0|Mağaza işaretleri (CC0, tek renk 24×24)|`verified` (2026-12-15)|CC0 dosyayı kapsar, marka hakkını değil. Ürün sahibi koşulları 2026-12-15'te doğruladı. Xbox, Nintendo ve Amazon 11.15.0'dan sonra kütüphaneden çıktığı için o sürümden alındı. Yollar `src/lib/brand-marks.ts` içinde üretilir, elle düzenlenmez.|
|Mağaza sahiplerinin marka yönergeleri|Kullanım koşulları|`verified` (2026-12-15)|Ürün sahibi tarafından doğrulandı. Bu oturumdan erişilemedi; tarih kayıtta `verifiedAt` olarak tutulur.|
|The Game Awards, BAFTA, AIAS, Game Choice|Ödül markaları|Kullanılmaz|Doğrulanmış izin ve veri yok. Ludex Podyum ayrı kalır.|

Öncelik: resmî izinli varlık, yetkili API, doğrulanmış basın kiti, lisansı ve marka kuralı doğrulanmış kütüphane, jenerik yedek. Doğrulanamayan görsel resmî diye etiketlenmez.

## Paket B · Kayıt ve BrandIcon

`src/lib/brands.ts` tek kayıttır. Her varlık kimlik, ad, kategori, aile ve nesil, IGDB kimliği, kaynak, resmî kaynak bağlantısı, kullanım kısıtı, izin durumu ve yedek monogramı taşır. IGDB logoları yalnız image_id, genişlik, yükseklik ve saydamlık olarak tutulur; açık, koyu ve tek renk varyantı IGDB'de yoktur, uydurulmaz.

- Platform kimliği önce katalog kimliğinden, sonra bilinen addan bulunur. Xbox One (49) ile Xbox Series X|S (169) ayrı kayıtlardır, aynı ailededir.
- Platform logoları `/api/brands` ile kaydın tamamı için tek IGDB sorgusunda gelir. Sunucu bir hafta, istemci oturumu ve cihazda bir hafta tutar; yalnız meta veri saklanır, görsel IGDB'den gelir.
- Şirket logoları oyunun kendi künye sorgusuyla gelir; ek istek yoktur.
- Mağaza yalnız oyunun katalog bağlantısının adresinden tanınır. Platformdan mağaza çıkarılmaz. Mağaza işareti yalnız bağlantının yanında, metin mürekkebiyle tek renk gösterilir; yeniden renklendirme, ortaklık, fiyat ya da bölge ifadesi yok.
- Logo görünüyorsa adın yerini alır; ad ekranda tekrarlanmaz, ekran okuyucu etiketi (`sr-only`) ve araç ipucu olarak kalır. Logo yoksa ya da yüklenemezse ad görünür (ürün sahibi kararı, 2026-12-15).
- Platform işareti yalnız tek bir modeli adlandırıyorsa kullanılır (PS2–PS5, PSP, Vita, Switch, 3DS, GameCube, Wii, Wii U, Windows, Mac, iOS, Linux, Android, Steam Deck). Xbox, eski Nintendo ve SEGA gibi aileye ortak işaretler kuşakları karıştıracağı için kullanılmaz; bunlarda IGDB'nin modele özel logosu, o da yoksa ad gösterilir.
- Tek renkli işaretler metin mürekkebiyle çizilir. IGDB rasterlarının koyu varyantı olmadığı için tek bir açık karo üzerinde durur.
- Çıkış platformları kendi bölümünde, eşit hücreli bir ızgarada gösterilir (hücre 44 px yükseklik, en az 72 px genişlik; logo 52×24 kutuya sığar). Liste aile sırasıyla (PlayStation, Xbox, Nintendo, PC, mobil, SEGA, diğer) ve en yeni kuşak önce dizilir; logosu olmayan platform aynı hücrede adıyla durur. Birden çok şirket künyede alt alta dizilir.
- Mağazalar künyenin üstünde, uygulama simgesi biçiminde karolar olarak gösterilir: Simple Icons'un kaydettiği marka rengi zemin, işaret kontrastı sağlayan mürekkep (beyaz ya da koyu, en az 3:1). Karo bağlantının kendisidir; adı erişilebilir ad ve araç ipucudur.
- Boyut kayıttaki en-boy oranından hesaplanır (`logoSize`): seviye başına yükseklik 20/28/40 px ve en fazla 84/120/160 px genişlik; yatay yazı ile kare amblem eşit görsel alana yaklaştırılır. Ölçü yüklemeden önce bilindiği için yerleşim kaymaz.
- Bileşen logo adresi tutmaz. `<BrandIcon brand level>` kullanılır.

|Düzey|Kutu|Kullanım|
|---|---|---|
|1 Mikro|30×18|Süzgeç, kart, kopya satırı. Yalnız logo varsa; yoksa ad tek başına kalır.|
|2 İşlevsel|44×26|Seçici ve bağlantı. Logo ve ad birlikte; listede logo bilinen satır varsa logosuz satır boş kutuyla hizalanır.|
|3 Editoryal|104×44|Şirket künyesi.|

Logo ölçüsü kayıttaki en-boy oranından hesaplanır ve oranı bozulmaz; yatay yazı ile kare amblem yakın görsel alanda durur. Logo yüklenemezse ad geri gelir. Logo kapak üzerine konmaz. Logolar renk değiştirilmeden kullanılır; gradyan ya da cam yok. Marka rengi yalnız mağaza karosunda, markanın kendi kayıtlı rengi olarak kullanılır.

## Paket C · Platform entegrasyonu

Platform seçici satırları, tetikleyici, koleksiyon platform süzgeci, koleksiyon kartının kopya satırı ve Kopyalarım listesi `BrandIcon` kullanır. Kimlik önce kopyanın ya da katalog kaydının platform kimliğinden çözülür. Platform ile sahiplik türü ayrı kalır: logo platformu, metin sahipliği söyler. Mağaza ya da servis kopyadan yalnız kullanıcının girdiği veriden okunur. Eski `.inventory-row span` ve `.vault-copy span:first-child` seçicileri iç içe kimlik kutusuna da uyuyordu; kural sahipleri doğrudan çocuk seçicisine daraltıldı.

## Paket D · Ayrıntı entegrasyonu

- Çıkış platformları: aynı metin, adın yanında mikro kimlik. Ekran okuyucu için ayraç korunur.
- Geliştirici ve yayıncı: IGDB şirket kimliği ve logosu künye satırında, işlevsel boyutta. Kimliksiz eski kayıtlar düz metin kalır. Kapakta şirket logosu yoktur.
- Bağlantılar: oyunun katalog bağlantıları arasında mağaza olanlar önce, adıyla ve jenerik mağaza simgesiyle gelir; mağaza logoları doğrulanana kadar gösterilmez. Fiyat, bölge, stok, ortaklık ya da affiliate ifadesi yoktur. Marka anasayfası mağaza sayılmaz.

## Paket E · Kalite

|Ölçüt|Durum|
|---|---|
|Kimlik doğruluğu|Katalog kimliği önce; Xbox One ve Series X\|S ayrı. Birim testleri.|
|Yükleme ve hata|Sabit kutu; logo hata verirse kutu boşalır, yerleşim kıpırdamaz. e2e.|
|Tekrar ve karmaşa|Ad görünürken monogram yok; logosuz listede hiza boşluğu da yok. e2e.|
|Erişilebilirlik|Kimlik `aria-hidden`; ad erişilebilir etiket olarak kalır.|
|Performans|Platform logoları için oturum başına en çok bir `/api/brands` isteği; sunucuda haftalık önbellek; `loading=lazy`, `decoding=async`.|
|Koşullar|Yalnız `api` ve `verified` logolar çizilir; IGDB görselleri yeniden barındırılmaz.|
|Kontrast|IGDB rasterlarının gerçek görünümü bu ortamdan doğrulanamadı (images.igdb.com erişilemez). Yerleşim gri test vekilleriyle doğrulandı; gerçek logolar Preview'da IGDB anahtarlarıyla kontrol edilmeli.|
