# LUDEX — MASTER REVISION 1.0
### Product Design, Data Architecture & Podyum Experience

## 0. Proje vizyonu ve öncelikler

Mevcut Gamecol projemizin ilk işlevsel sürümü üzerinden geliştirmeye devam edeceğiz.

Önceki çalışmamızın ardından başka bir tasarım çalışma ortamında uygulamanın görsel kimliğini, kullanıcı deneyimini, Podyum ödül sistemini ve 3D ödül objelerini kapsamlı biçimde geliştirdim.

Eklediğim dört görsel, uygulamanın onaylanmış ana tasarım referanslarıdır:

1. Ludex genel tasarım konsepti ve responsive arayüz.
2. Red Dead Redemption 2 üzerinden tasarlanan mobil oyun detay ekranı.
3. Podyum mobil arayüzü ve ödül verme deneyimi.
4. Podyum masaüstü arayüzü.

Uygulamanın görünen ürün adı bundan itibaren **Ludex** olacaktır. GitHub deposunun ve mevcut teknik proje tanımlayıcılarının değiştirilmesine gerek yoktur.

Ludex yalnızca bir oyun takip uygulaması olmayacaktır. Kişisel oyun arşivi, dijital ve fiziksel koleksiyon yönetimi, oyun keşif platformu, kişisel değerlendirme sistemi ve ödül organizasyonunun birleşimi olacaktır.

Uygulamayı önümüzdeki birkaç ay boyunca ağırlıklı olarak kendim kullanacağım. Bu nedenle ilk aşamada ticari lansman, geniş kullanıcı kitlesine yönelik büyüme stratejileri veya nihai görsel kusursuzluk öncelikli değildir.

**Önceliğimiz gerçek verilerle çalışan, güvenilir, güvenli ve sürdürülebilir bir uygulama oluşturmaktır.**

Geliştirme öncelikleri sırasıyla:

- Mevcut kaynak kodunun korunması.
- GitHub ve Vercel süreçlerinin tamamlanması.
- Gerçek IGDB katalog entegrasyonu.
- Neon Postgres veritabanı altyapısı.
- Veri normalizasyonu ve ilişkisel bütünlük.
- Kullanıcı hesabı ve cihazlar arası senkronizasyon.
- Fiziksel ve dijital koleksiyon yönetimi.
- Oyun detayları ve kişisel değerlendirmeler.
- Podyum'un eksiksiz işlevsel altyapısı.
- Best for Me mekanizması.
- Veri güvenliği, yedekleme ve migration.
- İlk onaylanan tasarımların uygulanması.
- Performans ve otomatik testler.
- Geçici kupa entegrasyonu.

Nihai 3D modeller, ileri seviye animasyonlar ve piksel seviyesindeki tasarım rafinasyonu sonraki revizyonlarda gerçekleştirilecektir.

---

# 1. Mevcut çalışma durumunun doğrulanması

GitHub deposu:

https://github.com/batuhanue/gamecol

Önceki çalışmamız kullanım limitine ulaşılması nedeniyle kesildi. Kaynak kod aktarımının ve Vercel deployment işlemlerinin tamamlanmış olup olmadığını öncelikle doğrula.

Yapılan son bağımsız kontrolde GitHub main dalında yalnızca README.md görünüyordu. Erişilebilen Vercel projeleri arasında da Gamecol veya Ludex bulunmuyordu. Bu bilgi önceki kontrolün sonucudur; mevcut durumu yeniden doğrula.

Öncelikle:

- Önceki çalışma ortamında geliştirdiğin bütün kaynak kodlarını kontrol et.
- Tamamlanan özellikleri, testleri ve belgeleri tespit et.
- Eksik GitHub aktarımını tamamla.
- Vercel proje ve deployment durumunu doğrula.
- Mevcut çalışan sürümü geri dönülebilir bir commit veya tag olarak sakla.
- Yeni revizyon için ayrı bir feature branch oluştur.
- Mevcut uygulamayı gereksiz yere sıfırdan geliştirme.
- Önceki çalışmada başarılı olduğu bildirilen 13 testi yeniden doğrula.
- Eksik veya gerçekten tamamlanmamış özellikleri tespit et.

Önceki kaynak kodları erişilebilir durumdaysa onları temel al. Erişilebilir değilse bu durumu açıkça bildir ve mevcut GitHub içeriği ile ürün belgelerinden mümkün olan altyapıyı kurtar.

Tamamlanmamış bir deployment, entegrasyon veya test başarılı olmuş gibi sunulmamalıdır.

---

# 2. Teknik mimari

Mevcut teknik mimariyi incele ve çalışan bileşenleri koru.

Temel teknoloji yaklaşımımız:

| Katman | Teknoloji |
|---|---|
| Uygulama | Mevcut web uygulaması ve framework |
| Versiyon kontrolü | GitHub |
| Hosting ve deployment | Vercel |
| İlişkisel veritabanı | Neon Postgres |
| Oyun kataloğu | IGDB |
| 3D model formatı | GLB / glTF |
| Nihai 3D model üretimi | Meshy AI |
| 3D görüntüleme | Three.js veya uygun hafif alternatif |
| Görsel tasarım | Ludex Design System |

Mevcut framework ve kütüphaneler uygun olduğu sürece değiştirilmemelidir.

## 2.1. Mimari ayrıştırma

Uygulama aşağıdaki katmanları birbirinden mümkün olduğunca bağımsız tutmalıdır:

- UI bileşenleri.
- Tasarım sistemi ve temalar.
- İş kuralları.
- Uygulama servisleri.
- Veri erişim katmanı.
- Harici API entegrasyonları.
- Kullanıcı hesabı ve oturum yönetimi.
- Varlık yönetimi.
- 3D görüntüleme sistemi.

Bir UI revizyonu veritabanı mimarisinin yeniden yazılmasını gerektirmemelidir. IGDB veya başka bir veri sağlayıcısındaki değişiklikler de bütün arayüzün değiştirilmesini gerektirmemelidir.

Gereksiz mikroservis mimarisi veya kişisel kullanım ölçeğine uygun olmayan karmaşık altyapılar kurma. Modüler, bakımı kolay bir uygulama tercih et.

---

# 3. IGDB katalog entegrasyonu

IGDB, Ludex'in temel oyun veri kaynağı olacaktır.

Örnek katalog yalnızca demo ve geliştirme amaçlı kullanılmalıdır. Gerçek kullanım aşamasında kullanıcı oyunları IGDB kataloğundan arayabilmeli ve koleksiyonuna ekleyebilmelidir.

## 3.1. Katalog kapsamı

IGDB tarafından gerçekten sağlanabilen veriler doğrultusunda aşağıdaki alanları destekle:

- Oyun kimliği ve adı.
- Alternatif oyun isimleri.
- Oyun açıklaması.
- Çıkış tarihi.
- Platformlar.
- Bölgesel çıkış bilgileri.
- Geliştirici ve yayıncı.
- Türler.
- Temalar.
- Oyun modları.
- Yaş derecelendirmeleri.
- Oyun kapakları.
- Artwork görselleri.
- Ekran görüntüleri.
- Fragmanlar ve video referansları.
- Oyun serileri ve franchise ilişkileri.
- DLC ve genişletmeler.
- Remake, remaster ve ana oyun ilişkileri.
- Benzer oyunlar.
- Mevcut harici puanlar ve kaynak bilgileri.

Bir alanın IGDB'de bulunması ile bütün oyunlarda eksiksiz şekilde dolu olması aynı şey değildir. Eksik bilgiler için uygun boş durumlar tasarla.

Orijinal oyun logoları, fiziksel baskı ayrıntıları, kutu içerikleri, oynama süreleri veya başarımlar IGDB tarafından sağlanmıyorsa bunları otomatik olarak mevcut kabul etme.

## 3.2. API mimarisi

- Twitch OAuth ve IGDB erişim bilgileri yalnızca sunucu tarafında tutulmalıdır.
- Client ID, Client Secret, erişim tokenları ve veritabanı bağlantı bilgileri istemciye açılmamalıdır.
- API çağrıları merkezi bir servis üzerinden yönetilmelidir.
- Token yenileme mekanizması bulunmalıdır.
- Cache, rate limiting, timeout ve kontrollü retry mekanizmaları uygulanmalıdır.
- Gereksiz tekrar sorguları önlenmelidir.
- Oyun aramalarında debounce ve sayfalama kullanılmalıdır.
- Harici servis kesintilerinde mevcut koleksiyon erişilebilir kalmalıdır.
- Kullanılan veri sağlayıcılarının güncel kullanım şartları, veri saklama ve görsel kullanım kuralları dikkate alınmalıdır.

Gerekli erişim bilgileri henüz girilmemişse güvenli yapılandırma mekanizmasını hazırla ve hangi adımları benim tamamlamam gerektiğini açıkça belirt.

Gizli anahtarları sohbet üzerinden paylaşmamı istemek yerine ilgili güvenli ortam değişkenleri panelinde nasıl tanımlayacağımı açıkla.

## 3.3. Katalog verilerinin yönetimi

IGDB üzerinden edinilen oyun verileri ile kullanıcıya ait kişisel veriler birbirinden ayrılmalıdır.

Örneğin oyun açıklamasının veya kapak görselinin harici kaynakta değişmesi, kullanıcının puanını, ödüllerini veya koleksiyon kayıtlarını etkilememelidir.

Veri kaynağı, harici oyun kimliği ve son güncellenme bilgileri saklanmalıdır.

Katalog kayıtlarının kontrollü yenilenmesi mümkün olmalıdır. Yenileme sırasında kişisel veriler üzerine yazılmamalıdır.

---

# 4. Neon Postgres ve ilişkisel veri mimarisi

Bu revizyonun en önemli bölümlerinden biri veritabanı mimarisidir.

Ludex uzun vadede çok sayıda oyun, farklı oyun sürümleri, fiziksel koleksiyon kayıtları, değerlendirmeler ve yıllık ödül geçmişi barındıracaktır.

Veritabanını yalnızca mevcut demo verilerini çalıştıracak şekilde tasarlama.

## 4.1. Veri varlıkları

Aşağıdaki mantıksal veri varlıklarını mevcut mimariyle karşılaştır ve uygun şekilde normalleştir.

| Veri varlığı | İşlev |
|---|---|
| Users | Kullanıcı hesapları |
| User Preferences | Görünüm ve kişiselleştirme |
| Games | Ana oyun kayıtları |
| Game External IDs | IGDB ve diğer kaynak kimlikleri |
| Platforms | Platform kayıtları |
| Game Releases | Platform ve bölge bazlı çıkışlar |
| Game Editions | Oyun sürümleri ve baskılar |
| Game Relationships | Seri, DLC, remake ve remaster ilişkileri |
| Companies | Geliştirici ve yayıncılar |
| Game Media | Kapak, artwork, video ve ekran görüntüleri |
| Collection Entries | Kullanıcının oyun koleksiyonu |
| Owned Copies | Sahip olunan farklı oyun kopyaları |
| Physical Copy Items | Fiziksel kutu içeriği ve kondisyon |
| Play Sessions | İsteğe bağlı oynama oturumları |
| Reviews | Kişisel incelemeler ve puanlar |
| Rankings | Manuel kişisel sıralamalar |
| Favorites | Favori oyunlar |
| Wishlists | İstek listeleri |
| Award Ceremonies | Yıllık Podyum törenleri |
| Award Categories | Ödül kategorileri |
| Award Criteria | Kategori değerlendirme kriterleri |
| Nominations | Aday oyunlar |
| Evaluations | Aday değerlendirmeleri |
| Award Winners | Ödül kazananları |
| Best for Me | Güncel tüm zamanların en iyisi |
| Best for Me History | Geçmiş seçimler |
| Assets | Görsel ve 3D varlık referansları |

Bu tablo zorunlu fiziksel tablo isimleri değildir. Mevcut kodu inceledikten sonra uygun ilişkisel şemayı oluştur. Aynı işlevi gereksiz biçimde tekrar eden tablolar üretme.

## 4.2. Veri bütünlüğü

- Primary key ve foreign key ilişkileri doğru kurulmalıdır.
- Harici oyun kimlikleri için uygun unique constraint kullanılmalıdır.
- Kullanıcıya ait kayıtlar kullanıcı kimliğiyle ilişkilendirilmelidir.
- Tekrarlı oyun kayıtları kontrol edilmelidir.
- Puan aralıkları veritabanı ve servis seviyesinde doğrulanmalıdır.
- İndeksler gerçek sorgu ihtiyaçlarına göre oluşturulmalıdır.
- Silme işlemlerinin ilişkili veriler üzerindeki etkileri belirlenmelidir.
- Ödül geçmişi yanlışlıkla kaybolmamalıdır.
- Kritik çok adımlı işlemler transaction içerisinde gerçekleştirilmelidir.
- Tarihsel kayıtlar ve güncel durum birbirinden ayrılmalıdır.
- Şema değişiklikleri sürümlendirilmiş migration ile uygulanmalıdır.

Kullanıcının bir oyunu koleksiyonundan çıkarması geçmiş yıllarda kazandığı ödüllerin veya daha önce yazılmış incelemelerin otomatik silinmesine neden olmamalıdır.

Ayrıca oyun, platform, sürüm, fiziksel kopya ve kullanıcı deneyimi kavramları birbirine karıştırılmamalıdır.

---

# 5. Kullanıcı hesabı ve cihazlar arası senkronizasyon

Uygulamayı telefon, tablet ve bilgisayardan kullanacağım. Dolayısıyla kişisel veriler yalnızca bir tarayıcının local storage alanında kalmamalıdır.

Mevcut yerel kayıt mimarisini koru ancak gerçek kişisel kullanım için Neon Postgres üzerinden güvenli bulut kaydını tamamla.

## 5.1. Hesap sistemi

- Güvenilir bir authentication yaklaşımı kullan.
- Oturum yönetimi güvenli olmalıdır.
- Kullanıcı yalnızca kendi özel verilerine erişebilmelidir.
- Sunucu tarafında her işlem için yetkilendirme kontrolü yapılmalıdır.
- Başlangıçta kişisel kullanım söz konusu olduğundan kayıt erişimi sınırlandırılabilir.
- İleride birden fazla kullanıcıyı destekleyebilecek veri mimarisi korunmalıdır.

Kişisel oyun puanları, notlar, incelemeler ve koleksiyon kayıtları varsayılan olarak özel olmalıdır.

Bu aşamada sosyal ağ, topluluk sistemi veya herkese açık kullanıcı profilleri geliştirme önceliğimiz değildir.

## 5.2. Senkronizasyon

- Farklı cihazlarda aynı koleksiyon görüntülenebilmelidir.
- Puanlar, ödüller ve notlar cihazlar arasında güncellenebilmelidir.
- Kayıt işlemlerinin başarı veya hata durumu kullanıcıya gösterilmelidir.
- Aynı kayıt üzerinde farklı cihazlarda yapılan değişikliklerde veri kaybı önlenmelidir.
- Mevcut optimistic concurrency mekanizması uygunsa korunmalıdır.
- Otomatik senkronizasyon başarısız olduğunda kullanıcı bilgilendirilmelidir.
- Bağlantı kesilmesi kayıtların sessizce kaybolmasına neden olmamalıdır.

Tam kapsamlı çevrimdışı senkronizasyon bu aşamada zorunlu değildir. Ancak yerel kayıt ile bulut kaydı arasındaki fark anlaşılır olmalıdır.

## 5.3. Mevcut yerel verilerin aktarılması

Bulut hesabı açıldığında mevcut yerel koleksiyon verileri güvenli biçimde aktarılabilmelidir.

- Aktarım öncesinde kayıtları doğrula.
- Kullanıcıya hangi verilerin taşınacağını göster.
- Demo verilerini gerçek koleksiyona otomatik aktarma.
- Tekrarlı kayıtları önle.
- Tekrar çalıştırılan aktarım işlemleri aynı verileri çoğaltmamalıdır.
- Aktarım başarısız olursa yerel verileri silme.

---

# 6. Koleksiyon mimarisi

Ludex'in önemli farklarından biri fiziksel ve dijital koleksiyonculuğu birlikte yönetmesidir.

Bir oyuna sahip olmak, o oyunu oynamak ve o oyunun farklı baskılarını koleksiyonunda bulundurmak ayrı kavramlardır.

Örneğin Grand Theft Auto V'in Xbox 360 fiziksel baskısına, Xbox Series X dijital sürümüne ve PC sürümüne aynı anda sahip olabilirim.

Bunlar aynı oyunla ilişkili farklı sahiplik veya kopya kayıtları olarak yönetilebilmelidir. Remake, remaster veya gerçekten farklı oyun kimliğine sahip sürümler ise katalog ilişkilerine uygun ele alınmalıdır.

## 6.1. Oyun durumları

Mevcut sistemdeki karşılıkları korunarak aşağıdaki durumlar desteklenmelidir:

- Henüz başlamadım.
- Oynuyorum.
- Ara verdim.
- Tamamladım.
- Yüzde 100 tamamladım.
- Bıraktım.
- Tekrar oynuyorum.

Oyun durumu, sahiplik türünden bağımsız olmalıdır.

## 6.2. Sahiplik türleri

- Fiziksel.
- Dijital.
- Abonelik.
- Ödünç.
- Sahip değilim.
- İstek listesinde.

Bir oyunun farklı platformlardaki kopyaları farklı sahiplik türlerine sahip olabilir.

Game Pass gibi bir abonelik üzerinden erişilen oyun otomatik olarak kalıcı biçimde sahip olunan dijital oyun sayılmamalıdır.

## 6.3. Fiziksel koleksiyon bilgileri

Her fiziksel kopya için gerektiğinde aşağıdaki bilgiler kaydedilebilmelidir:

- Platform.
- Baskı veya edition.
- Bölge.
- Orijinal çıkış sürümü.
- Standart, Deluxe veya Collector's Edition.
- Steelbook bilgisi.
- Kutu durumu.
- Disk veya kartuş durumu.
- Kullanım kılavuzu.
- Harita.
- Ek basılı materyaller.
- Koleksiyon içerisindeki diğer aksesuarlar.
- Genel kondisyon.
- Satın alma tarihi.
- Satın alma fiyatı ve para birimi.
- Kişisel notlar.
- İsteğe bağlı kişisel ürün fotoğrafları.

Kutu içeriği her oyun için aynı değildir. Bu nedenle yalnızca sabit dört alan yerine gerektiğinde özel bileşenler eklenebilen bir kontrol listesi düşün.

Jelatinli veya açılmamış olma durumu tek kalite ölçütü değildir. Orijinal kutu içeriğinin eksiksizliği ayrıca değerlendirilebilmelidir.

## 6.4. Koleksiyon arayüzü

- Kapak odaklı grid görünümü.
- Liste görünümü.
- Platform filtreleri.
- Sahiplik filtreleri.
- Oyun durumu filtreleri.
- Tür filtreleri.
- Favoriler.
- Fiziksel koleksiyon görünümü.
- Dijital koleksiyon görünümü.
- Puan bazlı sıralama.
- Manuel kişisel sıralama.
- Eklenme tarihi ve çıkış tarihi sıralaması.
- Arama.
- Kullanıcı tarafından oluşturulabilen özel koleksiyonlar için genişletilebilir altyapı.

Mevcut koleksiyon işlevlerini koru ve gereksiz yere yeniden geliştirme.

---

# 7. Ludex Design System

Eklediğim ilk dört Ludex referansı uygulamanın ana görsel hedefidir.

Daha sonra üzerinde çalıştığımız alternatif minimalist veya Cinematic Editorial tasarım yönüne geçme.

İlk Ludex tasarımının güçlü yönlerini koru:

- Sinematik oyun arka planları.
- Oyuna özgü görsel kimlik.
- Orijinal oyun logoları.
- Optik Liquid Glass navigasyon ve kontroller.
- Hacimli ve yuvarlatılmış oyun kartları.
- Çok katmanlı derinlik hissi.
- Koyu nötr tonlar.
- Dinamik renkler.
- Premium konsol ve medya platformu deneyimi.

Apple TV, Xbox ve PlayStation arayüzlerinden aldığımız içerik sunumu yaklaşımı korunacaktır.

## 7.1. Liquid Glass

Apple Liquid Glass yaklaşımını web ortamında mümkün olan ölçüde uygula.

Cam materyali yalnızca transparanlık ve blur efektinden oluşmamalıdır. Görsel olarak aşağıdaki karakteristiklere sahip olmalıdır:

- Kontrollü arka plan renk yansımaları.
- Kenarlarda optik ışık yoğunlaşması.
- Materyal derinliği.
- Doğal görünümlü ışık kırılmaları.
- Kontrollü bulanıklık.
- Yumuşak köşe geometrileri.
- Etkileşime tepki veren yüzeyler.
- Okunabilirliği koruyan kontrast.

Web uygulamasındaki materyali Apple'ın özel native render sisteminin birebir karşılığı gibi sunma.

Üç temel yüzey materyali tanımla:

**Optical Glass:** Navigasyon, seçili kontroller, butonlar ve önemli etkileşimler.

**Smoked Glass:** Bilgi panelleri, açılır menüler ve yardımcı katmanlar.

**Matte Surface:** Uzun metinler, listeler, formlar ve yoğun veri alanları.

Bu ayrım aynı tasarım ailesi içerisinde görsel hiyerarşi oluşturmalıdır.

## 7.2. AI slop görünümünden kaçınma

İlk referansları değiştirmeden aşağıdaki kalite kurallarını uygula:

- Yapay ve anlamsız dekoratif efektleri çoğaltma.
- Her bileşene aynı glow veya gradient efektini verme.
- Gereksiz neon renkler kullanma.
- Gerçek oyun görsellerini tercih et.
- Oyun logolarını mevcutsa koru.
- İçerik görsellerinin netliğini bozma.
- Her bilgiyi ayrı bir karta dönüştürme.
- Okunabilirliği ve negatif alanı koru.
- Standart SaaS dashboard estetiğine geçme.
- Görsel zenginliği tamamen ortadan kaldırma.

Bu kurallar mevcut tasarım referanslarımızı değiştirmek için gerekçe değildir. İlk referansların ihtişamı ve premium karakteri korunmalıdır.

Nihai marka logosu, ileri seviye sanat yönetimi ve detaylı materyal rafinasyonu bu aşamada öncelikli değildir.

---

# 8. Responsive mimari

Ludex mobil, tablet ve masaüstü cihazlarda eksiksiz kullanılabilmelidir.

Masaüstü tasarımını yalnızca küçülterek mobil tasarım oluşturma.

## Masaüstü

- Geniş sinematik oyun vitrini.
- Yüzen veya ekrana uygun adaptif navigasyon.
- Yatay oyun rafları.
- Geniş ekran alanından yararlanan yerleşimler.
- Klavye ve fare etkileşimleri.

## Tablet

- Yatay ve dikey kullanım desteği.
- Ekran oranına göre değişen içerik yerleşimi.
- Dokunmatik kullanıma uygun kontroller.
- Gerektiğinde genişletilmiş içerik panelleri.

## Mobil

- Yüzen Liquid Glass alt navigasyon.
- Başparmakla erişilebilen temel kontroller.
- Tam genişlikli sinematik görseller.
- Yatay kaydırılabilir oyun rafları.
- Native uygulama hissi veren sheet ve modal bileşenleri.
- Safe area desteği.
- Dokunmatik etkileşimlere uygun kontrol boyutları.

Ana navigasyon Keşfet, Koleksiyon, Podyum ve Günlük alanlarını içermelidir. Mevcut bilgi mimarisine uygun olarak profil, arama, istatistik ve ayarlar erişimleri eklenebilir.

---

# 9. Dinamik arka plan sistemi

Mevcut arka plan seçenekleri korunmalıdır:

- Dinamik.
- Aurora.
- Gece.

Dinamik modda seçilen oyuna veya açık oyun detay ekranına göre uygulamanın atmosferi değişmelidir.

- Oyunun artwork görseli ana atmosferi belirlemelidir.
- Vurgu renkleri oyun görsellerinden kontrollü olarak türetilebilir.
- Görseller gereksiz bulanıklaştırılmamalıdır.
- Metin bölgelerinde okunabilirliği koruyacak karartma uygulanmalıdır.
- Oyun değişiminde akıcı geçişler kullanılmalıdır.
- Arka planlar içeriğin önüne geçmemelidir.
- Düşük performanslı cihazlar için daha hafif görünüm bulunmalıdır.
- Reduced motion ve reduced transparency ayarları korunmalıdır.
- Görsel yükleme hatalarında fallback kullanılmalıdır.

Podyum genel arka plan sisteminden bağımsız, kendisine ait tören atmosferine sahip olacaktır.

---

# 10. Keşfet ana ekranı

Keşfet ekranı Apple TV, Xbox ve PlayStation deneyimlerine benzer biçimde içerik tüketimine odaklanmalıdır.

İlk Ludex referansındaki Assassin's Creed Valhalla vitrini bu ekranın temel kompozisyonunu göstermektedir.

Ana sayfada:

- Geniş sinematik hero alanı.
- Oyuna ait gerçek artwork.
- Mevcutsa özgün oyun logosu.
- Kısa oyun açıklaması.
- Temel oyun bilgileri.
- Oyun detayına geçiş.
- Koleksiyon ve favori aksiyonları.
- Kaldığın yerden devam et rafı.
- Son eklenen oyunlar.
- Kişisel koleksiyon vitrinleri.
- Favori oyunlar.
- Keşfedilecek oyunlar.
- Veri kaynağı elverdiğinde yeni veya yaklaşan oyunlar.

Hero ile diğer ekran bileşenleri birbirinden kopuk görünmemelidir. İlk referanstaki bütünleşik atmosfer korunmalıdır.

Veri kaynağında bulunmayan kişiselleştirilmiş öneriler yapay biçimde üretilmiş kullanıcı geçmişiyle desteklenmemelidir.

---

# 11. Oyun detay ekranı

Oyun detay ekranı Ludex'in en önemli arayüzüdür.

Eklediğim Red Dead Redemption 2 mobil tasarımı bu ekranın doğrudan referansıdır.

Her oyun kendi görsel dünyasını taşımalıdır. Ekran sıradan bir veritabanı kayıt formu veya oyun mağazası ürün sayfası gibi görünmemelidir.

## 11.1. Hero alanı

- Yüksek kaliteli oyun artwork'ü.
- Mevcutsa orijinal oyun logosu.
- Oyun adı.
- Geliştirici ve yayıncı.
- Çıkış yılı.
- Tür bilgileri.
- Yaş derecelendirmesi.
- Favori kontrolü.
- Koleksiyon durumu.
- Sahip olunan platformlar.
- Koleksiyona ekleme veya düzenleme aksiyonu.
- Kişisel puan ve güvenilir harici puanlar.

## 11.2. Genel bakış

- Oyun açıklaması.
- Oyun künyesi.
- Temel oynanış özellikleri.
- Geliştirici ve yayıncı bilgileri.
- Desteklenen platformlar.
- Çıkış tarihleri.
- Oyun modları.

## 11.3. İçerikler

- Fragmanlar.
- Ekran görüntüleri.
- Artwork galerisi.
- DLC ve genişletmeler.
- Serideki diğer oyunlar.
- Mevcutsa ilgili oyun sürümleri.
- Benzer oyunlar.

## 11.4. Kişisel bilgiler

- Kişisel puan.
- Oynama süresi.
- Tamamlama durumu.
- Oynama geçmişi.
- Başlama ve bitirme tarihleri.
- Manuel ilerleme yüzdesi.
- Sahip olunan fiziksel ve dijital kopyalar.
- Fiziksel koleksiyon detayları.
- Kişisel inceleme.
- Kişisel notlar.
- Spoiler kontrolü.
- Kazanılan Podyum ödülleri.
- Best for Me durumu.

Aynı oyunun farklı kopyaları sahiplik ekranında ayrılabilmeli, kişisel oyun deneyimi ise gereksiz tekrar yaratmadan yönetilebilmelidir.

## 11.5. Veri doğruluğu

Xbox, PlayStation ve Steam başarımları, oynama süreleri veya Metacritic puanları gerçek entegrasyon yoksa otomatik senkronize edilmiş gibi gösterilmemelidir.

Harici puanlarda kaynak açıkça belirtilmelidir.

Bulunmayan bilgiler için:

- Boş durum.
- Manuel kayıt.
- Kaynak bulunamadı bildirimi.
- İlgili alanın gizlenmesi.

gibi uygun yöntemler kullanılmalıdır.

Sıfır puan ile henüz puan verilmemiş olması birbirinden ayrılmalıdır.

Podyum'un siyah-altın teması genel oyun detay ekranına uygulanmamalıdır. Ödül materyalleri yalnızca ilgili ödül bileşenlerinde bulunmalıdır.

---

# 12. Kişisel değerlendirme, sıralama ve Günlük

Mevcut kişisel puanlama ve inceleme altyapısını koru.

Aşağıdaki kavramları birbirinden bağımsız tut:

1. Oyunun genel kişisel puanı.
2. Kullanıcının manuel oyun sıralaması.
3. Belirli bir Podyum kategorisindeki kriter puanları.
4. Podyum ödül kararı.
5. Best for Me seçimi.

Örneğin genel puanı 9,8 olan bir oyun manuel sıralamada 9,5 puanlı başka bir oyunun altında bulunabilir.

Kullanıcının tercihleri algoritmik puanlamayla zorunlu olarak eşitlenmemelidir.

Günlük bölümünde:

- Kişisel incelemeler.
- Oynama geçmişi.
- Bitirilen oyunlar.
- Kişisel notlar.
- Spoiler gizleme.
- Tarih bazlı görüntüleme.

desteklenmelidir.

İstatistikler gerçek kullanıcı kayıtlarından türetilmelidir. Sahte ilerleme oranları, küresel kullanıcı sıralamaları veya XP sistemleri oluşturma.

---

# 13. Podyum — Kişisel oyun ödül organizasyonu

Podyum, Ludex'in en özgün özelliklerinden biridir.

Mevcut basit ödül ve sıralama ekranını, The Game Awards törenlerinden ilham alan kişisel bir ödül organizasyonuna dönüştür.

Kullanıcı yalnızca oyunlara yıldız veren biri değil; kendi oyun dünyasının adaylarını belirleyen, değerlendiren ve ödüllerini açıklayan kişi gibi hissetmelidir.

## 13.1. Sanat yönetimi

Podyum genel Ludex ekranlarından farklı bir atmosfere sahip olacaktır.

Temel görsel yaklaşım:

- Elit.
- Smokin estetiği.
- Siyah saten.
- Şampanya altını.
- Törensel sahne aydınlatması.
- Zarif serif başlıklar.
- Kontrollü Liquid Glass.
- Prestijli ödül sunumu.

Renk paleti:

| Renk | HEX |
|---|---|
| Tuxedo Black | #090909 |
| Black Satin | #211F1C |
| Antique Gold | #B39A65 |
| Champagne | #DAC8A3 |
| Ivory | #F1EEE7 |

Eklediğim Podyum masaüstü ve mobil görsellerine sadık kal.

İleride kupaların geometrisinden türetilen özgün bir Podyum grafik sistemi oluşturabiliriz. Bu aşamada kapsamlı marka kimliği çalışmasına gerek yoktur.

## 13.2. Podyum ana ekranı

- Seçili yılın tören vitrini.
- Yıl seçimi.
- Töreni başlat.
- Törene kaldığı yerden devam et.
- Tören ilerlemesi.
- Adayları belirle.
- Değerlendir.
- Ödülleri ver.
- Son verilen ödüller.
- Ödül kategorileri.
- Geçmiş yılların arşivi.
- Best for Me özel alanı.

## 13.3. Yıllık tören mimarisi

Her yıl ayrı bir tören kaydı olarak yönetilmelidir.

Törenin yılı ile aday oyunların çıkış yılı birbirinden bağımsızdır.

Örneğin 2001 yılında çıkmış bir oyunu 2026 yılında ilk defa deneyimlersem 2026 Podyum törenimde aday gösterebilmeliyim.

Törenler için uygun durum yönetimi oluştur:

- Taslak.
- Aday belirleme.
- Değerlendirme.
- Ödül açıklama.
- Tamamlandı.

Kategori bazında ilerleme ayrıca takip edilmelidir.

Tamamlanan bir tören başka bir yılın töreni oluşturulduğunda sıfırlanmamalıdır.

## 13.4. Ödül kategorileri

Hazır kategoriler:

- Yılın Oyunu.
- En İyi Hikâye.
- En İyi Sanat Yönetimi.
- En İyi Müzik.
- En İyi Ses Tasarımı.
- En İyi Oynanış.
- En İyi Açık Dünya.
- En İyi Atmosfer.
- En Duygusal Oyun.
- En İyi Bağımsız Oyun.
- En Unutulmaz Deneyim.
- En Büyük Sürpriz.
- En Güçlü Nostalji.
- En İyi Karakter.
- En Huzur Verici Oyun.

Kullanıcı kategorileri düzenleyebilmeli, özel kategoriler oluşturabilmeli ve ilgili yıl için hangi kategorilerin kullanılacağını belirleyebilmelidir.

Bir kategorinin sonraki yıl yeniden adlandırılması geçmiş yıllardaki ödül kayıtlarını istemeden değiştirmemelidir.

Bunun için kategori şablonları ile törene ait kategori kayıtlarını gerektiğinde birbirinden ayır.

## 13.5. Aday sistemi

- Koleksiyondan oyun seçimi.
- Aynı kategoride tekrarlı adayların önlenmesi.
- Aday ekleme ve kaldırma.
- Aday sıralaması.
- Kategori bazlı kişisel notlar.
- Oyunların sinematik görselleriyle sunulması.

Aday sayısını gereksiz biçimde sabit bir değerle sınırlandırma.

Bir oyun aynı yıl birden fazla ödül kategorisinde aday olabilir ve birden fazla ödül kazanabilir.

## 13.6. Jüri değerlendirmesi

Her kategori kendisine uygun değerlendirme kriterlerine sahip olabilir.

Örneğin En İyi Sanat Yönetimi kategorisi:

- Görsel kimlik.
- Atmosfer.
- Dünya tasarımı.
- Özgünlük.
- Sanatsal bütünlük.

Kriter bazlı puanlama isteğe bağlı olmalıdır.

Kullanıcı özel kriterler oluşturabilmeli, gerekirse kriterlerin ağırlıklarını belirleyebilmelidir. Ağırlıklı puanlama kullanılacaksa hesaplama kuralları açık olmalıdır.

Puanlama tamamlandığında kategoriye ait değerlendirme puanı gösterilebilir.

Ancak en yüksek puana sahip aday otomatik olarak kazanan yapılmamalıdır. Nihai karar kullanıcıya aittir.

## 13.7. Ödül verme akışı

Podyum'un temel kullanıcı deneyimi aşağıdaki aşamalardan oluşmalıdır:

1. Kategori seçimi.
2. Adayların belirlenmesi.
3. Adayların sinematik biçimde sunulması.
4. İsteğe bağlı kriter bazlı puanlama.
5. Kişisel not ve gerekçelerin girilmesi.
6. Kazananın kullanıcı tarafından seçilmesi.
7. Kararın onaylanması ve mühürlenmesi.
8. Ödülün açıklanması.
9. Kupanın sunulması.
10. Ödülün arşivlenmesi.
11. Sonraki kategoriye geçiş.

Tören modunda kullanıcı normal uygulama deneyiminden farklı bir ortama girmelidir.

Zarf açma veya mühürleme etkileşimi ödülün açıklanma ritüelinin bir parçası olabilir.

İsteğe bağlı ses, kontrollü sahne ışığı ve sinematik geçişler kullanılabilir. Ancak nihai animasyon kalitesi bu revizyonun önceliği değildir.

Ucuz konfeti, sandık açma, XP kazanma veya klasik mobil oyun ödül efektleri kullanılmamalıdır.

Kullanıcı ödülleri oyunlara verir; sistem kullanıcıya rastgele başarı rozetleri dağıtmaz.

## 13.8. Tören kayıtları ve arşiv

- Tören yarıda bırakıldığında ilerleme korunmalıdır.
- Uygulama kapatılıp açıldığında kaldığı yerden devam edilebilmelidir.
- Aynı ödülün yanlışlıkla iki kez oluşturulması engellenmelidir.
- Her yıl ve kategori için geçerli kazanan ilişkisi veri seviyesinde korunmalıdır.
- Ödül gerekçesi, değerlendirme ve açıklanma tarihi saklanmalıdır.
- Geçmiş törenler görüntülenebilmelidir.
- Tamamlanan ödüller ilgili oyun detaylarında otomatik olarak görünmelidir.

Kullanıcı daha sonra kararını değiştirmek isterse kontrollü bir düzeltme akışı bulunabilir. Geçmiş kayıtların sessizce üzerine yazılmasından kaçın.

Törensel animasyonlar atlandığında ödülün işlevsel kayıt akışı bozulmamalıdır.

---

# 14. Best for Me — Tüm zamanların en iyisi

Best for Me, Ludex Podyum sisteminin en özel ödülüdür.

Yıllık GOTY ödülünün daha yüksek puanlı versiyonu değildir. Kullanıcının hayatında özel bir yere sahip olan oyunu temsil eder.

## İş kuralları

- Kullanıcı aynı anda yalnızca bir oyuna Best for Me unvanı verebilir.
- İlk seçim yapılana kadar alan boş olabilir.
- Ödül yıllardan bağımsızdır.
- Yeni yıl başladığında sıfırlanmaz.
- Puan ortalamasına bağlı değildir.
- Kullanıcının manuel sıralamasından bağımsızdır.
- Kullanıcı bilinçli olarak değiştirene kadar kalıcıdır.
- Seçim ve değişim tarihleri saklanmalıdır.
- Önceki Best for Me seçimlerinin geçmişi korunmalıdır.
- Kişisel gerekçe yazılabilmelidir.

Tek aktif Best for Me seçimi yalnızca arayüz üzerinden değil, veri seviyesinde de güvenceye alınmalıdır.

Ödül değiştirme işlemi önceki seçimin geçmişini koruyarak tek transaction içerisinde gerçekleştirilmelidir.

## Görsel kimlik

Best for Me kendi koyu burgonya ve kırmızı şarap tonlarına sahip olacaktır.

Ödül objesi oyun tarihindeki Memory Card'lardan esinlenerek tasarlanmıştır.

Memory Card seçiminin nedeni, oyun dünyasında kişisel ilerlemenin, geçirilen zamanın ve hatıraların kalıcı olarak saklanmasını temsil etmesidir.

Kupanın özellikleri:

- Burgonya optik kristal gövde.
- Hafıza kartı geometrisi.
- Altın elektronik bağlantı pinleri.
- Gövdeyi çevreleyen zarif altın metal şerit.
- Kristal üzerinde piksel tarzı kişisel yolculuk teması.
- Sade siyah mermer kaide.
- Gövde üzerinde yazı veya logo bulunmaması.

Best for Me alanı şu ekranlarda gösterilmelidir:

- Podyum ana ekranı.
- Kullanıcı profili.
- Ödül arşivi.
- İlgili oyunun detay ekranı.

Best for Me seçimi yapılmamışsa sistem demo bir oyunu gerçek kullanıcı tercihi olarak atamamalıdır.

---

# 15. 3D kupa altyapısı

Bu aşamada nihai 3D kupa üretimi gerçekleştirme.

Meshy AI üzerinde onayladığımız tasarımlara uygun modeller oluşturuldu. Nihai GLB dosyalarını daha sonra ben sağlayacağım.

Üç ödül türümüz vardır.

## GOTY

- Şeffaf, asimetrik ve köşeli optik kristal.
- Altın metal şerit.
- Siyah mermer kaide.
- Yazısız ve logosuz yüzey.

## Kategori ödülleri

- GOTY ile aynı temel geometri.
- Gümüş metal şerit.
- Şeffaf kristal.
- Siyah mermer kaide.
- Yazısız ve logosuz yüzey.

Bütün standart kategori ödülleri aynı gümüş kupa tasarımını kullanacaktır.

## Best for Me

- Burgonya Memory Card kristali.
- Altın bağlantı pinleri.
- Altın metal şerit.
- Kristal üzerindeki piksel teması.
- Sade siyah kaide.
- Yazısız ve logosuz gövde.

## 15.1. Geçici uygulama

Şimdilik:

- Statik kupa görselleri.
- Hafif geçici web modelleri.
- Mevcut optimize prototip modeller.

kullanılabilir.

Nihai modellerin eksik olması uygulamanın diğer özelliklerinin tamamlanmasını engellememelidir.

## 15.2. Varlık yönetimi

Ödül objeleri merkezi bir model ve asset tanımı üzerinden yönetilmelidir.

Örnek dosya yapısı:

- public/models/awards/goty.glb
- public/models/awards/category.glb
- public/models/awards/best-for-me.glb
- public/images/awards/goty.webp
- public/images/awards/category.webp
- public/images/awards/best-for-me.webp

Bu yollar mevcut proje mimarisine göre değiştirilebilir.

Nihai GLB dosyaları eklendiğinde ödül bileşenlerini veya veritabanı kayıtlarını yeniden geliştirmemiz gerekmemelidir.

Ödül kayıtları belirli bir geçici dosya yoluna değil, mantıksal ödül türüne bağlanmalıdır.

## 15.3. Gelecekteki 3D görüntüleme

Modüler görüntüleme altyapısı gerektiğinde şunları destekleyebilmelidir:

- GLB/glTF.
- PBR materyaller.
- Ortam ışığı ve yansımalar.
- Kristal materyallerinde optik transmission ve refraction.
- Kamera ölçeği normalizasyonu.
- 360 derece döndürme.
- Lazy loading.
- WebGL fallback.
- Mobil performans optimizasyonu.
- Görünmeyen sahnelerde render döngüsünün durdurulması.

Her küçük ödül kartında ayrı bir WebGL sahnesi oluşturma. Küçük bileşenlerde optimize edilmiş statik görseller kullan.

3D gösterim özellikle tören sahnesinde ve ödül detayında değerlendirilecektir.

## 15.4. Nihai Meshy modellerinin entegrasyonu

Sonraki revizyonda yüksek detaylı Meshy modelleri optimize edilerek uygulamaya alınacaktır.

Başlangıç performans hedefleri:

| Model | Önerilen üçgen hedefi |
|---|---:|
| GOTY / Kategori | 20.000–40.000 |
| Best for Me | 30.000–60.000 |

Bu değerler kesin sınırlar değildir. Görsel kalite, dosya boyutu, GPU yükü, materyaller ve gerçek mobil cihaz performansı birlikte değerlendirilecektir.

Yüksek detaylı orijinal modeller ayrıca saklanmalıdır.

Meshy veya Blender üzerinden retopoloji, materyal ayrıştırma ve doku optimizasyonu yapılabilir.

GOTY ve kategori kupaları aynı geometriyi paylaşabilir. Materyaller uygun biçimde ayrıştırılırsa iki farklı fiziksel ana model yeterli olacaktır.

Nihai 3D model entegrasyonu ayrı bir revizyon kapsamında ele alınacaktır.

---

# 16. Veri yedekleme, migration ve geri yükleme

Kişisel koleksiyonun zaman içinde değer kazanması nedeniyle veri kaybı kabul edilebilir bir durum değildir.

## Yedekleme

- Mevcut JSON dışa aktarma sistemini koru.
- Yedek dosyalarında şema versiyonu bulunmalıdır.
- Koleksiyon, sahiplik kayıtları, notlar, incelemeler ve ödül geçmişi kapsanmalıdır.
- Best for Me ve geçmiş seçimleri yedeklenebilmelidir.
- Kullanıcı tercihleri uygun şekilde dahil edilebilmelidir.
- Gizli anahtarlar yedek dosyalarına dahil edilmemelidir.
- Neon veritabanının mevcut planına uygun yedekleme ve kurtarma olanakları doğrulanmalıdır.

## Geri yükleme

- JSON şeması doğrulanmalıdır.
- Geçersiz veya bozuk kayıtlar engellenmelidir.
- İçe aktarma öncesinde özet gösterilmelidir.
- Birleştirme ve mevcut verileri değiştirme işlemleri açıkça ayrılmalıdır.
- Tekrarlı kayıt oluşması önlenmelidir.
- Geri yükleme başarısız olursa mevcut veri korunmalıdır.

## Migration

- Şema değişiklikleri sürümlendirilmelidir.
- Eski kayıtlar mümkün olduğunca geriye uyumlu tutulmalıdır.
- Mevcut local storage kayıtları gereksiz şekilde sıfırlanmamalıdır.
- Üretim verileri üzerinde yıkıcı migration çalıştırılmamalıdır.
- Riskli şema değişiklikleri öncesinde doğrulanmış yedek alınmalıdır.
- Migration ve geri dönüş prosedürleri belgelenmelidir.

---

# 17. Güvenlik

Uygulama kişisel kullanım amaçlı olsa da veri güvenliğinden taviz verilmemelidir.

- API anahtarlarını yalnızca sunucu ortam değişkenlerinde sakla.
- .env dosyalarını GitHub'a gönderme.
- GitHub deposuna gizli bilgiler veya kişisel koleksiyon yedekleri ekleme.
- Kullanıcı bazlı yetkilendirme uygula.
- API girdilerini doğrula.
- SQL injection ve XSS risklerini önle.
- Kullanıcı tarafından yazılan inceleme ve notları güvenli şekilde görüntüle.
- Güvenli oturum ve cookie yönetimi kullan.
- İlgili API uçlarında rate limiting uygula.
- Hata mesajlarında gizli sistem bilgileri gösterme.
- Loglarda token, şifre veya özel kullanıcı verileri tutma.
- Bağımlılıkları güvenlik açıkları açısından kontrol et.
- Dosya yükleme işlevlerinde tip, boyut ve erişim kontrolleri uygula.

Demo ortamı ile gerçek kullanıcı verileri birbirinden ayrılmalıdır.

Önizleme ortamlarının gerçek kişisel verileri korumasız biçimde açığa çıkarmamasına dikkat et.

---

# 18. Performans ve maliyet optimizasyonu

Ludex görsel olarak zengin bir uygulamadır ancak görsel kalite performansı feda etmemelidir.

- Responsive görsel boyutları.
- WebP veya uygun modern görsel formatları.
- Lazy loading.
- Hero görsellerinin uygun ön yüklenmesi.
- API cache.
- Veritabanı sorgularının optimizasyonu.
- Sayfalama.
- Gerektiğinde uzun listelerde virtualization.
- Gereksiz JavaScript paketlerinden kaçınma.
- Route veya bileşen bazlı code splitting.
- Ağır blur filtrelerini sınırlama.
- GPU dostu animasyonlar.
- Görünmeyen animasyonları durdurma.
- 3D modelleri ihtiyaç anında yükleme.
- Reduced motion ve reduced transparency.
- Yavaş bağlantılarda uygun yükleme ve hata durumları.

Başlangıçta Vercel, Neon ve IGDB'nin mevcut kullanım koşullarına uygun, kişisel kullanım ölçeğinde ekonomik bir yapı kur.

Gereksiz ücretli servisler veya abonelikler ekleme. Ücretli bir hizmet gerçekten gerekli hale gelirse nedenini ve alternatiflerini açıkla.

Performans iyileştirmeleri varsayımlara değil, mümkün olduğunca gerçek ölçümlere dayanmalıdır.

---

# 19. Otomatik testler ve kabul kriterleri

Mevcut testleri koru ve yeni işlevler için ek testler oluştur.

## Veri ve iş kuralları

- Aynı IGDB oyununun gereksiz yere çoğaltılmaması.
- Aynı oyunun farklı platform ve fiziksel kopyalarının yönetilebilmesi.
- Sahiplik türü ile oyun durumunun birbirinden bağımsız olması.
- Puan aralıklarının doğrulanması.
- Manuel sıralama ile puanların bağımsızlığı.
- Kullanıcı verilerinin doğru hesapla ilişkilendirilmesi.
- Yetkisiz kullanıcı erişiminin engellenmesi.
- Harici katalog güncellemelerinin kişisel verileri değiştirmemesi.
- Local storage aktarımının tekrarlı kayıt üretmemesi.
- Yedekleme ve geri yükleme.
- Eski şemaların güvenli migration işlemleri.

## Podyum

- Yıllık tören oluşturma.
- Özel kategori oluşturma.
- Aday ekleme ve kaldırma.
- Tekrarlı aday kontrolü.
- Kriter bazlı değerlendirme.
- Manuel kazanan seçimi.
- En yüksek puanın otomatik kazanan olmaması.
- Törenin yarıda bırakılıp devam ettirilebilmesi.
- Tekrarlı ödül oluşturmanın önlenmesi.
- Geçmiş yılların korunması.
- Koleksiyondan çıkarılan oyunun tarihsel ödüllerinin korunması.
- Best for Me'nin yıllardan bağımsız olması.
- Aynı anda yalnızca bir aktif Best for Me bulunması.
- Best for Me değişim geçmişinin korunması.

## API ve senkronizasyon

- IGDB başarılı yanıtları.
- Eksik katalog verileri.
- API timeout ve rate limit durumları.
- Başarısız token yenileme durumları.
- Cihazlar arası kayıt senkronizasyonu.
- Eş zamanlı düzenleme çatışmaları.
- Bağlantı kesildiğinde veri kaybının önlenmesi.
- Yetkilendirme kontrolleri.

## Arayüz

En az aşağıdaki ekran genişliklerinde kontrol yap:

- 390 px.
- 768 px.
- 1024 px.
- 1440 px.

Kontrol edilecekler:

- Yatay taşma.
- Okunabilirlik.
- Dokunmatik kontrol boyutları.
- Klavye navigasyonu.
- Focus yönetimi.
- Modal ve sheet davranışı.
- Dinamik arka planlar.
- Görsel yüklenemediğinde fallback.
- Geçici veya eksik GLB durumunda fallback.
- Tarayıcı çalışma hataları.
- Reduced motion.
- Reduced transparency.

Mevcut proje destekliyorsa aşağıdaki kontrolleri çalıştır:

- Typecheck.
- Unit test.
- Integration test.
- Production build.
- Playwright end-to-end testleri.

Gerçekten çalıştırılmayan testleri başarılı olarak raporlama.

Canlı IGDB ve Neon erişim bilgileri eksikse mock entegrasyon testleri yapılabilir ancak bunların canlı servis doğrulaması olmadığı açıkça belirtilmelidir.

---

# 20. Geliştirme sıralaması

Bütün özellikleri aynı anda ve plansız şekilde geliştirme.

Aşağıdaki aşamaları takip et. Her aşamada çalışan durumu koru.

## Aşama 0 — Recovery & Baseline

- Önceki kaynak kodlarının kurtarılması.
- Mevcut özelliklerin incelenmesi.
- GitHub aktarımının tamamlanması.
- Vercel durumunun doğrulanması.
- İlk çalışan sürümün korunması.

## Aşama 1 — Data Foundation

- Mevcut veri modelinin analizi.
- İlişkisel şemanın tamamlanması.
- Neon Postgres bağlantısı.
- Migration altyapısı.
- Authentication.
- Yetkilendirme.
- Güvenli ortam değişkenleri.
- Yerel verilerin aktarımı.

## Aşama 2 — Live Game Catalog

- IGDB OAuth.
- Gerçek oyun araması.
- Katalog verileri.
- Görsel ve medya verileri.
- Platform, sürüm ve oyun ilişkileri.
- Cache ve API hata yönetimi.

## Aşama 3 — Collection & Game Experience

- Fiziksel ve dijital koleksiyon ayrımı.
- Çoklu platform ve kopya yönetimi.
- Oyun detayları.
- Kişisel değerlendirmeler.
- Günlük.
- Sıralamalar.
- Cihazlar arası senkronizasyon.

## Aşama 4 — Podyum Experience

- Yıllık törenler.
- Ödül kategorileri.
- Aday sistemi.
- Kriter bazlı puanlama.
- Manuel kazanan seçimi.
- Ödül verme akışı.
- Ödül arşivi.
- Best for Me ve değişim geçmişi.

## Aşama 5 — UI Integration

- İlk dört onaylanan Ludex referansının uygulanması.
- Ortak design system.
- Liquid Glass bileşenleri.
- Responsive ekranlar.
- Dinamik arka planlar.
- Podyum'un ayrı tören kimliği.
- Geçici kupa görselleri veya modelleri.

UI çalışmaları önceki aşamalarda da ilgili işlevler geliştirilirken yapılabilir. Ancak görsel detaylar veri altyapısının tamamlanmasını geciktirmemelidir.

## Aşama 6 — Validation & Preview

- Veri bütünlüğü testleri.
- Güvenlik kontrolleri.
- Otomatik testler.
- Responsive görsel kontroller.
- Performans ölçümleri.
- Yedekleme ve geri yükleme doğrulaması.
- GitHub feature branch aktarımı.
- Vercel preview deployment.

## Sonraki revizyon — Final 3D Assets

- Nihai Meshy GLB dosyalarının eklenmesi.
- Materyal düzenlemeleri.
- Model optimizasyonu.
- Gerçek zamanlı ışıklandırma.
- İleri seviye tören animasyonları.
- Nihai kupa sunumu.

Bu son aşama mevcut revizyonun tamamlanması için ön koşul değildir.

---

# 21. Dokümantasyon

Mevcut belgeleri koru ve güncelle.

En az aşağıdaki konuların belgelenmesini istiyorum:

- Ürün vizyonu.
- Mevcut uygulama mimarisi.
- Veritabanı şeması ve ilişkileri.
- API sözleşmeleri.
- IGDB yapılandırması.
- Neon yapılandırması.
- Authentication.
- Ortam değişkenleri.
- Yerel ve bulut verilerinin yönetimi.
- Migration süreçleri.
- Yedekleme ve geri yükleme.
- Podyum iş kuralları.
- Best for Me iş kuralları.
- UI tasarım sistemi.
- Nihai GLB modellerinin eklenme yöntemi.
- Otomatik testlerin çalıştırılması.
- Deployment ve rollback prosedürleri.
- Bilinen sınırlamalar.
- Gelecek geliştirme aşamaları.

Bu belgeler başka bir geliştiricinin veya yapay zekâ geliştirme ortamının projeyi devralabileceği açıklıkta olmalıdır.

---

# 22. Teslim ve çalışma biçimi

Revizyon sonunda aşağıdaki çıktıları bekliyorum:

1. Mevcut kaynak kodlarının güvenli biçimde korunması.
2. Güncellenmiş ve çalışan uygulama.
3. GitHub feature branch bağlantısı.
4. Commit bilgileri.
5. Vercel preview bağlantısı.
6. Güncel veritabanı şeması.
7. Uygulanan migration bilgileri.
8. Mobil, tablet ve masaüstü ekran görüntüleri.
9. Otomatik test sonuçları.
10. Güvenlik ve performans değerlendirmesi.
11. Tamamlanan ve eksik özelliklerin listesi.
12. Gerekli harici entegrasyon yapılandırmaları.
13. Geçici kullanılan görsel ve 3D varlıkların listesi.
14. Sonraki geliştirme aşamasının yol haritası.

Canlı production sürümüne geçmeden önce preview ortamında değerlendirme yapacağım.

Geliştirme sırasında erişim bilgileri veya harici yapılandırmalar nedeniyle engellenen bir özellik varsa diğer bağımsız işlevlerin geliştirilmesine devam et. Gerçekten doğrulanamayan bir entegrasyonu tamamlanmış olarak işaretleme.

Çalışmaları anlamlı commit'lere böl. Tek bir devasa değişiklik içerisinde bütün projeyi yeniden oluşturma. Kullanım limiti veya çalışma ortamı kesintisi yaşandığında yapılan işlerin kaybolmaması için kaynak kodları ve ilerleme belgelerini güvenli biçimde sakla.

Her aşamanın sonunda hangi işlerin tamamlandığı, hangi testlerin çalıştığı ve sonraki aşamanın ne olduğu anlaşılabilir olmalıdır.

---

# 23. Nihai ürün felsefesi

Ludex, kişisel oyun dünyamın dijital arşivi olacaktır.

Bugün oynadığım bir oyunun, yıllar önce sahip olduğum fiziksel baskının, kişisel incelemelerimin ve kendi verdiğim ödüllerin yıllar sonra da erişilebilir olmasını istiyorum.

Bu nedenle veri bütünlüğü, güvenilirlik ve sürdürülebilirlik bizim için görsel mükemmellikten daha önceliklidir.

İlk dört tasarım referansımız Ludex'in görsel kimliğini belirlemeye devam edecektir. Bu tasarımların ihtişamını koru, alternatif minimalist bir tasarıma geçme ancak nihai görsel rafinasyonun mevcut geliştirmeyi yavaşlatmasına izin verme.

Podyum ve Best for Me, Ludex'in özgün ürün kimliğinin temel parçalarıdır.

Nihai kupaları daha sonra entegre edeceğiz.

Şimdiki hedefimiz, gerçek verilerle güvenilir biçimde çalışan ve önümüzdeki aylarda aktif olarak kullanabileceğim bir Ludex oluşturmaktır.

Mevcut çalışmayı inceleyerek başla ve bu ana revizyon talimatı doğrultusunda geliştirmeye devam et.