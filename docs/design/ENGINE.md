# Ludex Design Engine 1.0

Discovery Engine neyin gösterileceğine, Design Engine nasıl sunulacağına karar verir. Efekt veya render motoru değildir: ortak tasarım kararlarının tek sahibidir. Yeni bir yüzey sıfırdan karar üretmez, buradaki rolleri devralır. Ölçülerin kaynağı `src/app/foundation.css`; marka ve kapak kararları `src/lib/brands.ts` ve `src/components/cover-art.tsx` içindedir.

## Görsel hiyerarşi

| Düzey          | İçerik                               | Uygulama                                                                     |
| -------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| 1 Birincil     | Oyun, ana görsel, ana işlem          | Kapak ve sahne kenardan kenara; tek `button.primary`; `--display`/`--title`  |
| 2 İkincil      | Bölüm başlıkları, önemli değerler    | `h2`/`h3` ve `--section`/`--headline`; puan ve süre değerleri kalın, tabular |
| 3 Destekleyici | Platform, tür, tarih, sahiplik       | `--meta`, `--muted`, logo slotu; çerçevesiz                                  |
| 4 Bağlamsal    | Künye, teknik ayrıntı, çıkış takvimi | `details` içinde, istenince açılır                                           |

Bir ekranda aynı anda tek birincil işlem olur. Destekleyici bilgi kutuya alınmaz; satır, logo ve metin rengiyle ayrılır.

## Mekân

Taban ölçek 4, 8, 12, 16, 20, 24, 32, 40, 48 (`--s-*`). Bileşenler ham adımı değil rolü kullanır:

| Rol               | Değer        | Kullanım                               |
| ----------------- | ------------ | -------------------------------------- |
| `--space-tight`   | 4            | ikon ile etiket, logo ile sayı         |
| `--space-related` | 8            | bir grubun öğeleri, etiket ile alan    |
| `--space-group`   | 16 → 20 → 24 | bir bölümdeki gruplar (dar, 768, 1120) |
| `--space-section` | 32 → 40      | bölümler arası dikey ritim             |

İlişkili iki öğe yakın, farklı gruplar kontrollü uzak durur. Bir ölçü dar ve geniş düzende değişecekse değişim rolün tanımında yapılır, bileşende değil.

## Kontrol geometrisi

Aynı roldeki kontroller aynı yükseklik, iç boşluk, yazı ve ikon boyunu taşır; yalnız genişlik içeriğe göre değişir. `--control-h` ince işaretçili 768+ düzende 40, dokunmatik veya dar düzende 44. Düğme, ikon düğme, araç düğmesi, arama alanı, seçim ve tek satırlı girişler bu yüksekliği kullanır; çok satırlı metin en az iki kontrol boyundadır. Metin girişleri telefonda yakınlaştırmayı önlemek için 16 px kalır. Form kontrollerinin tek sahibi foundation.css'teki `:where()` kurallarıdır; bileşenler yükseklik veya dolgu yeniden tanımlamaz.

Ölçüm (`scripts/design-engine-audit.ts`, aynı arşiv): koleksiyon araç çubuğu önce 40/42/62 (768–1440) ve 44/46 (390), sonra her genişlikte tek değer (40 veya 44). Deneyimim alanları önce 44, 46 ve 50 px karışıktı.

## Logo Engine

Her düzeyin bir slotu var (`logoLevels`): mikro 48×20, işlevsel 72×26, editoryal 128×40, ızgara hücresi 56×24. İşaret slota görünür mürekkebiyle sığdırılır, oranı korunur, hiçbir marka gerilmez.

1. Kayıtlı tek renkli işaretlerin mürekkep sınırı ve yoğunluğu `scripts/brand-optics.ts` ile tarayıcıda ölçülür, `src/lib/brand-optics.ts` olarak yazılır.
2. IGDB raster logoları için görsel sunucusu izin verirse saydam kenarlar ve yoğunluk cihazda bir kez ölçülür ve saklanır; izin yoksa dosya kutusu kullanılır. Görsel bu ölçüm için yeniden barındırılmaz.
3. Optik ağırlık `genişlik × yükseklik × √yoğunluk` bir düzeyde sabittir: dolu bir amblem, ince bir yazı logosundan küçük çizilir; geniş logo dar logonun boyuna indirgenmez.
4. Izgarada slot sabittir ve işaret ortalanır. Bir sayının veya metnin yanında slot yüksekliği sabit kalır, genişlik mürekkebe kapanır; böylece çizilen işaret ile sayı arasındaki mesafe her markada aynıdır. Sayılar tabular rakamla yazılır.
5. Marka bazlı düzeltme gerekirse kayıtta, gerekçesiyle tanımlanır; bileşende ölçek verilmez. Hak ve kaynak kuralları [BRAND](BRAND.md) içinde.

## Cover Rendering Engine

`CoverArt` koleksiyon ve keşif kartlarının tek kapak bileşenidir. Çerçeve `--cover-ratio`, IGDB'nin kapak kutusu 264:374. IGDB kapakları çerçeveyi tam doldurur; 3:4 kutular ve 2:3 SteamGridDB veya yerel görseller her kenardan yaklaşık %3 kaybeder, başlıklar kesilmez. Çerçeveden %12'den fazla sapan görseller (kare retro kutular, yatay tanıtım görselleri) kırpılmaz; oyunun renginde bütün olarak gösterilir. Görsel yoksa çerçeve aynı boyda kalır ve oyunun adını taşır. Puan rozeti ve ilerleme çizgisi çerçeveye göre konumlanır. Tam boy kapak incelemesi özgün görseli kullanır.

Ölçüm: aynı 11 oyunluk arşivde boşluklu kapak önce 4 (en büyük 162 px, liste görünümünde 9), sonra yalnız bilinçli olarak bütün gösterilen 2 aykırı görsel.

## Oyun Detayı 2.0

Tek sahibi `src/app/detail.css`. Üst kimlik eldeki sanata göre seçilir: anahtar görsel varsa sinematik sahne, yalnız kutu varsa kapak, hiçbiri yoksa kapak boyunda adlı bir çerçeve ile başlık (boş sahne yok). Yapımcı ve yıl yalnız varsa yazılır. Puanlar tek bir kompakt grupta, yalnız var olan değerlerle gösterilir; kişisel puan yoksa "—" yerine "Puan ver" daveti çıkar. Telefonda etiket ve sayı ayrı satırda, geniş ekranda orta noktayla birleşir.

Genel Bakış kart değil açık bölümlerdir: editoryal özet (66ch), kenara taşan ekran görüntüsü rafı, karşılaştırmalı süre çubukları, künye. 900 px üzerinde kişisel kayıt (durum, süre, ilerleme, "Deneyimimi aç") yanda sabit durur, altında akışta yer alır. Süre çubukları en uzun tahmine oranlanır, ilerleme değildir; kaynak ve gönderim sayısı altta kalır. İstatistikler sekmesi aynı değer grubunu kullanır; ödül kimliği (Podyum) değişmez, not alıntı olarak okunur.

## Deneyimim

Form ızgarası yerine üç bölüm: **Benim değerlendirmem** (büyük okunur puan, ince kaydırıcı, hassas puan, puanı kaldır), **Oyun yolculuğum** (durum, süre ve ilerleme yerinde düzenlenen değerler, gerçek ilerleme çubuğu, başlangıç ve bitiş bir zaman çizgisinde), **Oyun günlüğüm** (inceleme, spoiler işareti, notlar, oynama geçmişi). Değerler dinlenirken değer gibi görünür; imleç ya da odakla denetime dönüşür (`.inline-edit`). Erişilebilir adlar, taslak, doğrulama ve kayıt yolu değişmedi. İnceleme yazma girişinden açılınca günlük ilk sıradadır. Oturum ekleme formu istekle açılır; oturumlar tarihli liste olarak okunur.

## Sınırlar

Bu motor rol ve geometri sahibidir, renk veya hareket eklemez. Kurumsal görünümden uzaklaşmak neon, gradyan veya dekoratif ikon eklemek değildir; önce kutu, çerçeve ve tekrar eden kompozisyon kaldırılır.
