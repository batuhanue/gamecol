# Tasarım kararları ve kaynaklar

Kullanıcı referansı **Ludex Referans UI Paketi** ve Foundation 1.0 ürün kararlarını belirler. Aşağıdaki oturumlar tasarım gerekçesidir. Web uygulamasında yerleşik Apple API'si veya birebir piksel standardı varsayılmadı.

- Ayrı Podyum menüsü konum algısını bozuyor. [Gezinme](https://developer.apple.com/videos/play/wwdc2022/10001/) ve [tanıdıklık](https://developer.apple.com/videos/play/wwdc2026/250/) gerekçesiyle ortak kabuk. Tören kimliği sahnede kalır. Sekme koordinatları ve geri dönüş korunmazsa kabuk değişikliğini düzelt.
- Arşivde vitrinin tekrarı ilk oyunu itiyor. [Bilgi hiyerarşisi](https://developer.apple.com/videos/play/wwdc2025/359/) gereği kopya ayrıntısı ikinci katmanda. İlk karta erişim hızlanırken işlev gizlenmemeli. Puan ve kopyaya erişim testleri zorunlu.
- Her kartta cam okunurluğu azaltıyor. [Materyaller](https://developer.apple.com/videos/play/wwdc2025/219/) ve [geometri](https://developer.apple.com/videos/play/wwdc2025/356/) doğrultusunda Qore G4 kaynaklı mevcut SDF motoru navigasyonda tutulur. Mat içerik daha az yansıtır. Kontrast veya kaydırma bozulursa opak alternatife dön.
- Marka yazısı ve metin tutarsızdı. [Tipografi](https://developer.apple.com/videos/play/wwdc2020/10175/) gerekçesiyle sistem yığını ve boyuta göre aralık. Platform metrikleri değiştiğinden dar ve büyütülmüş metinle doğrula.
- [Fiziksel hareket](https://developer.apple.com/videos/play/wwdc2018/803/) için süre kilidi yerine src/lib/motion.ts yayları. Hızlı hedef değişimi ve azaltılmış hareketi karşılaştır. Cihazda takılma varsa optik yükü önce azalt.

## Yerel okuma kaynakları

Depo kökünde `sh scripts/design-sources.sh` incelenen Git nesnelerini yalnız .design-sources altında ayrı tutar. Kurulumda veya derlemede çalışmaz. Üçüncü taraf betik çalıştırma. Önce wu/SKILL.md ve references altındaki tokens, heritage, cross-platform, code-audit, hig/liquid-glass belgelerini incele. Etkileşimde emil/skills/apple-design ve animation-performance altındaki SKILL.md belgelerine bak. Tam revizyonlar kilit betiğinde. Kaynakların aynı adlı dosyalarını birleştirme. Güncel Apple HIG, tarihsel metinlerden önceliklidir. Yerel kalite hedefleri ürün kararlarıdır.
