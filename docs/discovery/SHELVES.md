# Raf kaydı

Kaynak: `src/lib/discover/shelves.ts`. Her raf: `id`, başlık, açıklama (hangi ölçüyü kullandığını söyler), aile (`live`, `editorial`, `history`, `event`), varyant (`rail`, `ranked`, `feature`, `event`), yükleme katmanı (1 ilk açılış, 2 kat altı, 3 isteğe bağlı), önbellek süresi, ilk sayı (16), en az sayı (6), alan profili, tekrar politikası, `dated`, `unowned`, `needs` ve `plan(ctx)`.

`plan` `null` dönerse raf kapalıdır (`inactive`) ve `needs` nedenini söyler. Örnek: "Yeniden gündemde" geçmiş popülerlik kaydı olmadığı için kapalı.

Puan rafları (`rank`) bir aday havuzunu (200–300) oy sayısına göre çeker, sonra Bayesçi güvenle yeniden sıralar: az oyla gelen 100 binlerce oyla gelen 92'nin önüne geçemez. Eşitlikte IGDB kimliği kullanılır; sayfalar karışmaz.

Öznel nitelikler (rahatlatıcı, hikâye odaklı) yalnız puandan çıkarılmaz; bu yüzden bu raflar yok. Süre rafları IGDB'nin oyuncu süresi kaydını (ana hikâye, `hastily`) kullandığını söyler; süre uydurulmaz.
