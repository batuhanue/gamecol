# Doğrulama

| Alan | Test |
|---|---|
| Taksonomi, uygunluk, açık içerik | `tests/discover.test.ts` |
| Filtre birleşimleri, adres çubuğu, eksik değer | `tests/discover.test.ts` |
| Bayesçi güven, kayıt bütünlüğü (30–50 raf, TTL'ler) | `tests/discover.test.ts` |
| Katman yükü: istek sayısı ve önbellekten ikinci çağrı | `tests/discover.test.ts` |
| Kısmi hata: raf `unavailable`, demo yok, toparlanma | `tests/discover.test.ts` |
| Deterministik sayfalama, tekrar yok | `tests/discover.test.ts` |
| Daraltma kapsamının açıklanması | `tests/discover.test.ts` |
| Etkinlik bağlantıları yalnız https | `tests/discover.test.ts` |
| Kanonik tekrar, seri çeşitliliği, tekrar sınırı | `tests/discover.test.ts` |
| "Tümünü gör" sayfalama, geri, kaydırma konumu, 390 px taşma | `tests/e2e/discovery.spec.ts` |
| Katalog girişleri, filtre paneli, sıralama, kapsam notu | `tests/e2e/discovery.spec.ts` |

IGDB bu geliştirme ortamından erişilemez; tüm sağlayıcı testleri sahte sağlayıcıyla yapılır. Gerçek veriyle ölçüm Preview'da yapılır. Ölçülmemiş performans veya öznel kalite iddiası yazılmaz.
