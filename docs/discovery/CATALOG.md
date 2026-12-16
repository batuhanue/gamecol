# Tam katalog

Keşfet içinde ikinci katman: "Kataloğu keşfet" bölümü ve "Tüm filtreler". Yeni gezinme sekmesi yok. Geri düğmesi ve tarayıcı geri tuşu Keşfet'e, bırakılan kaydırma konumuna döner.

## Filtreler (hepsi IGDB kimliği, sunucuda uygulanır)

| Filtre | IGDB alanı | Birleşim |
|---|---|---|
| Platform | `platforms` | herhangi biri `= (…)` |
| Tür, tema, oyun modu | `genres`, `themes`, `game_modes` | hepsi `= […]` |
| Bakış açısı | `player_perspectives` | herhangi biri |
| Dönem | `first_release_date` | UTC yıl sınırları |
| Puan tabanı | `rating` / `aggregated_rating` | en az 3 oy şartıyla |
| Seri, franchise, şirket | `collections`, `franchises`, `involved_companies.company` | tek kimlik |
| Oyun tipi | `game_type` | taksonomiden doğrulanmış kimlikler |
| Süre | `game_time_to_beats.hastily` | **daraltma**: kaydı olan ilk 500 oyun |
| Türkçe | `language_supports` (`language`, `language_support_type`) | **daraltma**: ilk 500 kayıt |

Daraltılmış filtrelerde sonuç sayfası `scope` alanıyla bunu söyler ve arayüz not olarak gösterir.

## Sıralamalar

Popüler (`total_rating_count`), en yeni (yalnız çıkmış oyunlar), en eski, oyuncu puanı (en az 10 oy), eleştirmen puanı (en az 3 inceleme), A–Z, en çok beklenen (çıkmamış veya tarihsiz, `hypes > 0`), en kısa (süre kaydı sırası). Eksik değer hiçbir zaman sıfır sayılmaz: o ölçüye göre sıralamada kaydı olmayan oyun listeye girmez.

## Uygunluk

- `version_parent = null`: sürümler (Deluxe, GOTY) ana oyunun altında kalır.
- Ana raflar: ana oyun, remake, remaster, genişletilmiş oyun. Katalog bunlara bağımsız genişleme ve portu ekler. DLC ve genişleme paketi ayrı kalır.
- Açık cinsel içerik teması (IGDB "Erotic", taksonomiyle doğrulanan kimlik) raflardan ve gezintiden çıkarılır; olgun derecelendirmeli ana akım oyunlar çıkarılmaz; isimle arama yine bulur.
- Kişisel sahiplik bilgisi katalog sorgusuna girmez; arşiv değişmez.

Boş arama artık gündemi değil, popüler katalog sayfalarını gösterir (`/api/games?browse=1`).
