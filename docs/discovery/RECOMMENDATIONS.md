# Kişisel öneriler

Kaynak: `src/lib/discover/recommend.ts` (tarayıcıda çalışır), aday havuzları `POST /api/discover/personal`.

## Veri akışı ve gizlilik

1. Zevk profili tarayıcıda arşivden çıkarılır (`tasteProfile`).
2. Sunucuya yalnız **tohum** gider (`seedOf`): sevilen oyunların IGDB kimlikleri (en çok 20), bu oyunların IGDB "benzer oyun" kimlikleri (80), en güçlü 5 tür ve 4 tema adı, sahip olunan platform kimlikleri (8) ve fiziksel kopya platformları (6). Şema `strict`: başka alan reddedilir.
3. Puanlar, saatler, durumlar, inceleme metni, notlar ve kopya ayrıntıları cihazdan çıkmaz. Hiçbir veri yapay zekâ servisine gönderilmez; ML yok.
4. Sunucu tohumla en çok iki IGDB isteği yapar (sevilen oyunların seri kimlikleri, sonra tek multiquery'de beş havuz). Yanıt `private, no-store`; paylaşımlı önbelleğe yazılmaz (testle doğrulanır).
5. Sıralama, açıklama ve sahip olunanların ayıklanması yine tarayıcıda yapılır.

## Sinyaller

Açık eylemler örtük olanlardan ağır basar: puan ((p−5)/5), favori (+1), ödül (+1), yılın oyunu kazananı (+1,5), kategori kazananı (+0,75), Best for Me (güncel +2, geçmiş +1). Örtük sinyaller yarım ağırlıkla: bitirildi (+0,5), oynanıyor (+0,4), bekleyen/istek (+0,15), saat (logaritmik, en çok +0,3), fiziksel kopya (+0,15). Bırakılan oyun kendiliğinden olumsuz değildir. Sevilen eşiği 0,8.

## Puanlama

Benzerlik 30, kişisel eşleşme 25, kalite 15 (Bayesçi), platform 15, yenilik 10 (aynı seriden sahip olunan oyun arttıkça düşer), güncellik 5. Eksik sinyal sıfır sayılmaz; kalan ağırlıklar yeniden normalize edilir.

Açıklama yalnız gerçek bir benzerlik varsa yazılır (IGDB benzerlik kaydı ya da tür/tema/seri örtüşmesi ≥ 0,4): "The Witcher 3 gibi". Aksi halde "Sık oynadığın türden" ya da "Yüksek puanlı". Eşit yakınlıktaki sevilen oyunlar açıklamaları paylaşır; bir oyun bir rafta en çok 3 öneriyi açıklar (birden çok ilgi kümesi, tek oyun baskın değil).

## Raflar

Sana özel (ana sayfada), Favorilerine benzer, Sıradaki oyunun (arşivde bekleyenler), Seriyi tamamla (çıkış sırası; hikâye sırası değildir), Koleksiyonuna yakışacak (fiziksel kopya platformları; satın alma çağrısı yok), Platformlarına uygun, Henüz keşfetmediklerin. Ana sayfada yalnız "Sana özel" rafı ve diğerlerine giden çipler var; tüm liste "Tümünü gör" ile bellekte sayfalanır.

## Soğuk başlangıç

Sevilen oyun sayısı 3'ün altındaysa kişisel raf gösterilmez, istek de yapılmaz; genel raflar "sana özel" diye etiketlenmez. Anket yok.

## Doğrulama

`tests/recommend.test.ts`: A (boş), B (açık dünya/hikâye RPG), C (bağımsız/kısa), D (eski nesil Xbox fiziksel koleksiyoncu), E (co-op), F (geniş, yüksek puanlayan) kullanıcıları; tohumun içeriği; eksik sinyal; sunucu istek sayısı ve önbellek yazmama. `tests/e2e/discovery.spec.ts`: rafın görünmesi, açıklama, isteğin inceleme metni içermemesi.
