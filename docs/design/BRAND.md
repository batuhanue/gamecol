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
|Simple Icons|Vektör marka simgeleri (CC0)|`unverified`|CC0 dosyayı kapsar, marka hakkını değil. Doğrulanmadan arayüze girmez.|
|Steam, Xbox, Microsoft marka yönergeleri|Kullanım koşulları|`unverified`|Bu oturumdan erişilemedi. Mağaza logoları doğrulanana kadar ad ve jenerik bağlantı simgesiyle gösterilir.|
|The Game Awards, BAFTA, AIAS, Game Choice|Ödül markaları|Kullanılmaz|Doğrulanmış izin ve veri yok. Ludex Podyum ayrı kalır.|

Öncelik: resmî izinli varlık, yetkili API, doğrulanmış basın kiti, lisansı ve marka kuralı doğrulanmış kütüphane, jenerik yedek. Doğrulanamayan görsel resmî diye etiketlenmez.
