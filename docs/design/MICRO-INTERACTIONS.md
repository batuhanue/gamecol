# Katalog ve kişisel seçimler

Foundation 1.0 geçerli. 16 px gruplar, 8 px satır içi boşluk, 12 px kontrol köşesi, 16–18 px ince çizgi simgeleri ve sola hizalı metin kullanılır. Sağdaki değerler aynı eksende biter. Ortak hedef yüksekliği dokunmatik ekranda 44, işaretçide en az 40 CSS pikselidir. Yüzen araçlar optik katmanı kullanabilir. Bilgiler ve formlar mat kalır.

| Öğe | Durum ve davranış |
|---|---|
| Kısa seçici | Etiketli select, varsayılan seçim bilinmiyorsa açık boş durum. |
| Aranabilir seçici | Yerinde açılır. Arama odağı, yön tuşları, Tab ve Enter. Escape yalnızca seçiciyi kapatır ve tetikleyiciye döner. Boş eşleşme seslendirilir. |
| Popover ve menü | Kısa işlemde kompakt yerleşik dialog. Bağlamsal görsel düzenleme kendi düğmesinden açılır. Gizli jest gerekmez. |
| Bölümlü seçim | Tek etkin aria-pressed. Takip ve kopya aynı kayıt eylemine gider. |
| Satır içi değer | Durum, puan ve süre düzenlemesi aynı oyunda kalır. Bilinmeyen puan boş kalır. |
| Puan | 0–10, 0,1 adım. Aralık ve sayısal giriş ortak değeri düzenler. Kaldır ayrı işlemdir. |
| Tarih | Yerel date kontrolü, satın alma için boş başlangıç. |
| Ayrıntı | Yerleşik details ve summary ile isteğe bağlı alanlar açılır. |
| Aç/kapa | İşaret kutusu ve görünür metin birlikte hedef oluşturur. |
| Sahiplik | Kopya türü ve çıkış platformu seçilmeden ekleme kapalıdır. Platform değişince baskı sıfırlanır. |
| Kayıt | Hata paneli açık tutar. Kayıt beklerken taslak bilgisi gösterilir. Bulut onayı yalnız sunucu yanıtından sonra gelir. |
| Ses | Kısa sentez tonu görünür geri bildirime eşlik eder, onun yerine geçmez. Ses dokunulan yüzeyin malzemesidir: optik gezinme cama vurulmuş çubuk, içerik ve sayfalar oyun kutusu ve kapağı, anahtar mandal, başarı oturan disk, hata keçeye vuruş, ödül kristal kupa. Her ana bölüm aynı dörtlü dizide kendi perdesinde çalar ve vuruş lens hedefe vardığında gelir. Aynı anda en güçlü ton çalar; hızlı tekrar alçalır, yeni hareket eskisini söndürür. Ses üç olaya bağlıdır: temas, varış, tamamlanma. Başarı sesi işlemin sonucunda çalar: cihazda kayıtta hemen, bulutta sunucu onayından sonra; bekleyen taslak sessizdir, üst üste kayıtlar tek kez, en son sürüm doğrulanınca çalar, bağlantı dönünce tamamlanan kayıt yalnız durum satırında görünür. Kodun taşıdığı odak, hover ve yazma sessizdir. Görünüm → Ses içinde kapatılır ve düzeyi ayarlanır. Tercih cihazda kalır, arşive yazılmaz. |

Klavye odağı tek renkli (`--focus`) açık dış halka, seçim işaret ve metinle görünür. Arama alanında halkayı alan çizer, içindeki giriş ikinci bir halka eklemez. Hover ince işaretçide zemin vurgusudur. Basış geri bildirimi ortak düğme geçişini kullanır. Hareket azaltıldığında dönüşüm kalkar. Yüklenme ve hata metinleri seçimleri sıfırlamaz. Kaydetme animasyona bağlı değildir. Dar ekranda kısa işlem alttan açılır. Uzun detayda mevcut dialog korunur. Yeni rota geri dönüş, odak iadesi ve açık taslakların taşınmasını gerektireceği için kapsam dışında tutuldu.

Kaynaklar [Picker ve menüler](https://developer.apple.com/videos/play/wwdc2020/10205/), [Etkileşim](https://developer.apple.com/videos/play/wwdc2018/804/), [Giriş](https://developer.apple.com/design/human-interface-guidelines/entering-data), [Sheet](https://developer.apple.com/design/human-interface-guidelines/sheets), [Slider](https://developer.apple.com/design/human-interface-guidelines/sliders). Ölçüler Ludex ürün kararlarıdır.
