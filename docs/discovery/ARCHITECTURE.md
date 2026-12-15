# Keşfet 2.0 — mimari

Keşfet beş katmandan oluşur: **Öne çıkan** (vitrin), **Canlı** (gündem, takvim), **Kişisel** (koleksiyona dayalı), **Seçki** (veri destekli temalar, dönemler, etkinlikler) ve **Katalog** (filtrelenebilir tam katalog). Mikroservis yok. Her motor `src/lib/discover/` altında bir modüldür.

| Motor | Dosya | İş |
|---|---|---|
| Raf kaydı | `shelves.ts` | Her raf bir kayıt: amaç, seçim ölçütü, sıralama, önbellek süresi, ilk sayı, en az sayı, varyant, tekrar politikası, açık/kapalı koşulu. Yeni raf = yeni kayıt, yeni JSX değil. |
| Orkestratör | `engine.ts` | Rafları en az istekle doldurur: daraltma ön sorguları tek multiquery'de, raf sorguları onarlı multiquery'lerde. Her raf kendi durumunu taşır. |
| Katalog sorgusu | `query.ts` | Filtreler kimlik (ID) listesidir ve sunucuda tek `where` olur. Birleştirilemeyen filtreler (Türkçe dil, oyun süresi) aday kümesini daraltır ve sonuç bunu açıkça söyler. |
| Taksonomi | `taxonomy.ts` | Tür, tema, mod, bakış açısı, oyun tipi, durum, dil destek tipi, popülerlik tipi; IGDB'den tek multiquery, Türkçe etiketler. Kimlikler sabit kodlanmaz, IGDB'den doğrulanır. |
| Kalite | `quality.ts` | Kanonik tekrar ayıklama, seri çeşitliliği, ana sayfada oyun tekrar sınırı. Saf işlevler; sunucu ve istemci ortak kullanır. |
| Gündem | `../discovery.ts` | `rankSignals` (ziyaret 50, istek listesi 20, oynayan 30; sıra tabanlı normalizasyon). Sinyaller satış ya da oyuncu sayısı olarak sunulmaz. |

## Akış sözleşmesi (v2)

`GET /api/discover?tier=1|2|3` → `{ version: 2, generatedAt, tier, shelves: ShelfView[], partial }`

`GET /api/discover?shelf=<id>&page=<n>` → `{ version: 2, shelf: ShelfView }` ("Tümünü gör")

`GET /api/catalog?<filtreler>&page=<n>` → `{ version: 2, games, page, hasMore, scope?, asOf }`; `?taxonomy=1` filtre sözlüğünü verir.

`ShelfView.state`: `fresh`, `stale` (yenileme başarısız, son kopya gösteriliyor), `empty` (en az sayının altında), `unavailable` (sağlayıcı hatası, önbellek yok), `inactive` (koşulu sağlanmıyor; örn. geçmiş popülerlik kaydı olmadığı için "Yeniden gündemde"). Bir rafın hatası ekranı bozmaz; demo oyun asla sessizce yerine konmaz.

Geriye uyumluluk: `/api/games?mode=live` eski üç raflı akışı (v1) aynen verir. Boş arama yalnız `browse=1` ile katalog gezintisine döner, böylece eski istemciler bozulmaz.

## Önbellek ve hız sınırı

- IGDB sınırı saniyede 4 istek, eşzamanlı 8. Süreç içindeki sınırlayıcı (260 ms aralık, 8 eşzamanlı) tek IGDB istemcisinde toplanır (`src/lib/igdb.ts`), ama sunucusuz ortamda küresel değildir. Küresel koruma Neon'daki `rate_limits` tablosudur (`igdb-owner`, saniyede 3).
- Raf süreleri kayıtta: gündem 30 dk, yeni çıkanlar 2 sa, takvim 4–6 sa, puan rafları 12–24 sa, dönemler 48–72 sa, taksonomi 7 gün. Bayat kopya süresin dört katı kadar tutulur.
- Bellek önbelleğinin arkasında isteğe bağlı paylaşımlı Neon önbelleği vardır (`migrations/006_discovery_cache.sql`). Tablo yoksa sessizce bellekle devam eder. Yalnız katalog verisi saklanır; kişisel veri bu tabloya girmez.
- N+1 yok: bir katman = taksonomi (önbellekte) + en çok bir daraltma isteği + ⌈raf/10⌉ multiquery.

## Gizlilik

Keşfet ve katalog uçları kişisel veri okumaz ve yazmaz. Kişisel öneriler (Paket C) yalnız kimlik ve tür adları gibi herkese açık katalog terimleriyle sorgu kurar; inceleme metni hiçbir sağlayıcıya ya da yapay zekâ servisine gönderilmez. Kişisel yanıtlar `private, no-store` olarak döner ve paylaşımlı önbelleğe yazılmaz.

İlgili belgeler: [SHELVES](SHELVES.md), [CATALOG](CATALOG.md), [CONTENT-QUALITY](CONTENT-QUALITY.md), [RECOMMENDATIONS](RECOMMENDATIONS.md), [VALIDATION](VALIDATION.md).
