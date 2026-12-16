# Doğrulama

| Alan                                                        | Test                          |
| ----------------------------------------------------------- | ----------------------------- |
| Taksonomi, uygunluk, açık içerik                            | `tests/discover.test.ts`      |
| Filtre birleşimleri, adres çubuğu, eksik değer              | `tests/discover.test.ts`      |
| Bayesçi güven, kayıt bütünlüğü (30–50 raf, TTL'ler)         | `tests/discover.test.ts`      |
| Katman yükü: istek sayısı ve önbellekten ikinci çağrı       | `tests/discover.test.ts`      |
| Kısmi hata: raf `unavailable`, demo yok, toparlanma         | `tests/discover.test.ts`      |
| Deterministik sayfalama, tekrar yok                         | `tests/discover.test.ts`      |
| Daraltma kapsamının açıklanması                             | `tests/discover.test.ts`      |
| Etkinlik bağlantıları yalnız https                          | `tests/discover.test.ts`      |
| Kanonik tekrar, seri çeşitliliği, tekrar sınırı             | `tests/discover.test.ts`      |
| "Tümünü gör" sayfalama, geri, kaydırma konumu, 390 px taşma | `tests/e2e/discovery.spec.ts` |
| Katalog girişleri, filtre paneli, sıralama, kapsam notu     | `tests/e2e/discovery.spec.ts` |

IGDB bu geliştirme ortamından erişilemez; tüm sağlayıcı testleri sahte sağlayıcıyla yapılır. Gerçek veriyle ölçüm Preview'da yapılır. Ölçülmemiş performans veya öznel kalite iddiası yazılmaz.

## Ölçümler

`npx tsx scripts/discovery-metrics.ts` deterministik sahte bir IGDB (2000 oyun + taksonomi) üzerinde ana sayfa planını çalıştırır ve aşağıdaki tabloyu yazar. Haftalık seçki ve dönem rotasyonu ISO haftasına bağlı olduğu için tekrar oranları haftadan haftaya biraz değişir.

| Ölçü                                                                                   | Değer                                     |
| -------------------------------------------------------------------------------------- | ----------------------------------------- |
| Kayıttaki raf                                                                          | 39                                        |
| Ana sayfa bölümleri (vitrin + raflar + katalog girişi; Devam Et ve Sana özel varsa +2) | 7                                         |
| Ana sayfa IGDB isteği, soğuk önbellek                                                  | 4                                         |
| Ana sayfa IGDB isteği, sıcak önbellek                                                  | 0                                         |
| Ana sayfadaki kart (ilk 16)                                                            | 80                                        |
| Tekil oyun                                                                             | 80                                        |
| Tekrar oranı, sınırdan önce                                                            | 1.2%                                      |
| Tekrar oranı, sınırdan sonra                                                           | 0.0%                                      |
| Bir seriden en çok (raf başına ilk 12)                                                 | 3                                         |
| Sayfa 1+2 ortak oyun (puan rafı)                                                       | 0                                         |
| Puan rafının iki sayfası için IGDB isteği                                              | 1                                         |
| Gecikme                                                                                | ölçülmedi (IGDB bu ortamdan erişilemiyor) |

### Önce / sonra (aynı oyunlar ve arşiv, Playwright, 390 ve 1440 px)

| Ölçü                       | Önce (main)              | Sonra                                |
| -------------------------- | ------------------------ | ------------------------------------ |
| Ana sayfa bölümü           | 4                        | 10                                   |
| Ana sayfa rafı             | 3                        | 7 (+ katalog girişi, kişisel çipler) |
| Ana sayfadaki kart         | 48                       | 82                                   |
| Kişisel raf                | 0                        | 1 ana sayfada, 7 "Tüm raflar"da      |
| Gezilebilir kategori       | 3                        | 45 (38 genel + 7 kişisel)            |
| "Tümünü gör" sayfalaması   | yok                      | 20'şer, geri + kaydırma konumu       |
| Yazmadan katalog gezintisi | yok (boş arama = gündem) | filtre + sıralama, 24'er             |
| 390 px yatay taşma         | yok                      | yok                                  |
