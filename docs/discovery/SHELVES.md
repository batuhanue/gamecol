# Raf kaydı

Kaynak: `src/lib/discover/shelves.ts`. Her raf: `id`, başlık, açıklama (hangi ölçüyü kullandığını söyler), aile (`live`, `editorial`, `history`, `event`), varyant (`rail`, `ranked`, `feature`, `event`), yükleme katmanı (1 ilk açılış, 2 kat altı, 3 isteğe bağlı), önbellek süresi, ilk sayı (16), en az sayı (6), alan profili, tekrar politikası, `dated`, `unowned`, `needs` ve `plan(ctx)`.

`plan` `null` dönerse raf kapalıdır (`inactive`) ve `needs` nedenini söyler. Örnek: "Yeniden gündemde" geçmiş popülerlik kaydı olmadığı için kapalı.

Puan rafları (`rank`) bir aday havuzunu (200–300) oy sayısına göre çeker, sonra Bayesçi güvenle yeniden sıralar: az oyla gelen 100 binlerce oyla gelen 92'nin önüne geçemez. Eşitlikte IGDB kimliği kullanılır; sayfalar karışmaz.

Öznel nitelikler (rahatlatıcı, hikâye odaklı) yalnız puandan çıkarılmaz; bu yüzden bu raflar yok. Süre rafları IGDB'nin oyuncu süresi kaydını (ana hikâye, `hastily`) kullandığını söyler; süre uydurulmaz.

## Ana sayfa düzeni

Kaynak: `src/lib/discover/home.ts`. Sıra: vitrin, Devam Et, Gündemde, (Sana özel — Paket C), Kataloğu keşfet, Yeni çıkanlar, Bu hafta çıkacaklar, Haftanın seçkisi, En çok beklenenler, Eleştirmenlerin seçimi, Gizli cevherler, Oyuncuların favorileri, Dönem seçkisi, Etkinlikler. Rastgele karıştırma yok: haftalık ve dönem seçkisi ISO hafta numarasıyla döner, hafta içinde sabittir.

İki parti: ilk istek gündem, yeni çıkanlar, bu hafta ve beklenenleri getirir; ikinci istek ardından gelir (`/api/discover?shelves=…`, en çok 12 raf). Başarısız ya da en az sayının altındaki raf gizlenir; bayat raf varsa sayfa bunu söyler. "Arşivindekiler gösterilmez" diyen raflarda (gizli cevherler, kaçırdıkların) arşivdeki oyunlar istemcide düşer; arşiv sunucuya gitmez.

Tarihli kartlar kaydın hassasiyetini gösterir: gün, ay ("Mart 2027"), çeyrek ("2027 · 3. çeyrek"), yıl ya da "Tarih belirsiz". IGDB'nin yeni `date_format` alanı ve eski `category` alanı ikisi de okunur. Port ve sürümler ilk çıkış sayılmaz (`version_parent = null`, ana rafta port yok).

## Kütüphane ve etkinlikler

"Kataloğu keşfet" altındaki **Tüm raflar** ekranı kayıttaki doldurulabilir her rafı (şu an 38) aileye göre listeler; kişisel raflarla birlikte 45 kategori. Veri eksikliği nedeniyle kapalı raflar ("Yeniden gündemde") listelenmez.

Etkinlik rafı IGDB `events` kaydından gelir: ad, tarih aralığı, logo, gösterilen oyunlar, https resmî bağlantılar, varsa video ve canlı yayın. Ödül, aday ya da sponsorluk çıkarımı yapılmaz; Podyum ayrı kalır. Ana sayfada etkinlik varsa dönem seçkisinin yerini alır; yoksa dönem seçkisi görünür.
