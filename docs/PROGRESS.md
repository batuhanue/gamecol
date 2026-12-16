# Ludex 1.1 — checkpoint ledger

## Package 0 — recovery (2026-12-11)

- Active branch: `feature/ludex-revision-1-1`. Previous feature checkpoint `0a6b9b5f9ab95d444bda78de63fd916f3166babd` retained; main `ceadfa76c9cf295730b89fd5b50746f691902d52` untouched. Local recovery tag `baseline-ludex-1.0`.
- Git remote verified. No uncommitted prior changes. Prior revision preview `dpl_HQFwMoqkfm2bwoYaETyQi8fbUJLL` READY. Production latest observed `dpl_RJBKgL3EQhYiXf8ZxSvB767odqsU` READY on main.
- Baseline revalidation: 10 existing unit/embedded PostgreSQL tests PASS, typecheck PASS, build PASS. Previous original 13 tests were verified at the preceding checkpoint; current 8 browser tests still to rerun.
- Neon Marketplace resource `neon-erin-forest`, Frankfurt, free, connected to Preview and Production. Env metadata (names only): DATABASE_URL, DATABASE_URL_UNPOOLED, IGDB_CLIENT_ID, IGDB_CLIENT_SECRET, STEAMGRIDDB_API_KEY, NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL present. Missing OWNER_PASSWORD_HASH, SESSION_SECRET.
- Read-only preview build probe (`scripts/probe-services.mjs`) executes fixed catalog queries and SELECT-only database checks; does not print secrets, personal rows or connection URLs. No production migration or write. Actual environment separation not yet proven.
- Previous 1.0 source recovered: normalized schema migration 001, archive entries, ceremony and Best for Me models, UI prototype. SQL v0 bug no longer in revision path; need extended regressions. No confirmed live migrations.
- Official references: https://api-docs.igdb.com/ (application credentials, cache permitted, attribution); https://neon.com/docs/guides/vercel-managed-integration (preview branch support, verify actual setting); https://www.steamgriddb.com/api/v2 (assets API). SteamGridDB artwork is linked, no blanket license claim.
- Next: reliability, local draft recovery, archive/re-add, actual probe result; then service integration. Qore reference HEAD `50ce3f9c363000eadbbe2d3fe63dc29e19566fc2` retrieved read-only.

## Package 1 — Critical Reliability

- Recovery commit `c0285b01447a91b0ca988645b86b032b7cd42363`, preview `dpl_Hh8RqKAsCQZwMRKLRaK54jPmrFJg` READY.
- Real build-context probe: Neon `SELECT 1` succeeded; legacy, rate limits, migration ledger, relational users and save function all absent. No write attempted. Production scope configured, not actually queried. IGDB OAuth plus three live queries returned IDs 732 (GTA SA), 740 (Halo CE), 335434 (Disco Elysium search exact title, edition still needs review), covers and platform data. SteamGridDB Ori 5253486 returned 17 heroes/10 logos/50 grids; RDR2 and GTA SA did not match strict name/year, no automatic match. Owner auth false; managed auth configured but unverified.
- Reproduced original conditional INSERT bug using actual isolated PGlite PostgreSQL engine. Existing relational save accepts 11 successive versions, rejects stale and competing first-write attempts; migration SQL reruns in test DB and rollback tested. PGlite serializes queries: independent Neon concurrency still needs verification. No production DB changes.
- Implemented versioned owner draft envelope, recovery on reload, conflict blocking, debounced serial saves, online retry, error/status indicators, backup before replacement import; preserved archive and review on re-add, repeat remove idempotent, archive appears in journal.
- Files: src/lib/drafts.ts, src/components/use-library.ts, gamecol.tsx, game-detail.tsx, settings.tsx, src/lib/model.ts, tests/reliability.test.ts, tests/e2e/drafts.spec.ts.
- Typecheck/build PASS. 13 unit/SQL tests, 10 Chromium E2E PASS (including failed save/reload and stale draft no-write, original flows and responsive widths). Live service auth/isolated DB migration still pending.
- Next: live-service error contracts, SteamGridDB server adapter/selection, authentication tooling and health; request Neon connection for safe branch inspection/migration. Do not migrate shared production from Preview.

## Package 2 — Live Services adapter checkpoint

- Previous safe commit `3d87a293ccbc3ee67642a0485a1b6ce7d177bad0`. Actual first live probe results above. Subsequent Preview invokes the actual IGDB/SteamGridDB adapters for fixed test games.
- IGDB live/demo search explicit; unauthenticated and unconfigured distinct errors, no silent fallback; pagination UI, OAuth renewal/coalescing, validated responses and Steam IDs from IGDB external-games metadata.
- SteamGridDB server adapter: bounded cache, serial requests, fixed endpoints, bearer auth, category/dimension filters, blocked NSFW/humor/epilepsy, safe CDN URLs; matching uses Steam ID where available or exact title/year, manual edition review otherwise. Personal hero/logo/cover/landscape/icon choices stored on entry (not global catalogue metadata). Detail picker and preferred cover/hero rendering implemented; further integration into all shelves and Podyum remains.
- Owner auth retained: scrypt+environment-bound signed, DB-revocable sessions; migration 002 prepared, not applied live. Windows-compatible hidden terminal password setup writes gitignored file without printing secrets. Neon Auth and Realtime evaluated; not enabled in app. Owner credentials absent; no live login possible yet. Authenticated health route; configuration vs real query states.
- Typecheck/build PASS; 16 unit/SQL/provider tests PASS (provider fixtures, not live); 10 Chromium E2E PASS. New .env example names only. Setup guide updated.
- Neon direct connection suggested so isolated branches can be inspected and migration run safely. Preview-production isolation and live DB writes have NOT been verified. Next: multi-copy editing, legacy import safety, backup merge, reference-specific optical lab, further provider checks.

## Packages 3 & 5 — collection, records, migration and backup checkpoint

- Previous safe commit `894fb1263e4e61c732d3ed7476f7f09f886cad07`, preview `dpl_AfHjANVXPPd7L1yeYBaJcVcvoScU` READY.
- Actual adapter probe: IGDB original GTA SA 732 (2004, cover, 10 platforms), Halo CE 740 (2001, cover, 4 platforms), Portal 2 72 (2011, cover, 6 platforms). SGDB Ori 5253486 via Steam App 1057090, 17 heroes/10 logos/24 eligible portrait options; RDR2 5249031 via Steam App 1174180, 24 heroes/24 logos/24 covers. SGDB original SA candidate 1352 lists 2005 (PC release), separate from Definitive Edition 5301278 (2021); intentionally requires manual verification. Next probe verifies candidate artwork without assigning it. Neon connected read-only; no tables. Owner auth still unconfigured, no live authenticated saves.
- Multi-copy editing with independent copy ID, platform/edition/region/ownership/condition/purchase price/date/custom checklist. Legacy fields shown safely and migrated upon copy edit. Filter matches all copies. Explicit IGDB identity link preserves local game ID/history; duplicates rejected. Collection record PATCH uses optimistic version and writes only one entry, associated copy/review rows and ranking; combined changes still use atomic full snapshot. Migration 003 updates metadata, adds patch and guarded legacy import. Import script writes backup outside repository and verifies record signatures. Migration runner uses locked transaction on direct Postgres connection, not unsupported multi-statement HTTP prepared query.
- Backup preview shows counts, merge rejects differing duplicate records and conflicting Best for Me; replace takes a backup. Game detail gains personal notes/progress/dates and sourced IGDB metadata. Known limits: no separate play-session rows yet; global version remains intentionally conservative; merge conflict resolution is manual.
- Validation 18 unit/SQL/provider cases PASS (including isolated Postgres record update, duplicate physical copies, legacy version and idempotency) + 10 Chromium E2E PASS, typecheck/build PASS. Live 001–003 unapplied. No production changes.
- Next: isolated Optical Lab and reference UI/motion; continue Neon branch verification when connection available.

## Package 7 — Optical Lab checkpoint (before integration)

- Previous safe commit `f343126540b6a538a36216cb06c9bc6dcc47198f`, READY preview `dpl_AcCi1A4tyFT3Tfirxnx7nBkmSFto`. Actual SGDB San Andreas candidate 1352 returned 24 heroes, 24 logos and 24 covers; requires manual verification of 2004/2005 release difference, not silently linked. All three live IGDB queries reaffirmed. Provider probe is now opt-in to avoid repeating requests on every preview build; live migration and auth still pending.
- Qore lowercase LiquidGlassSurface, MobileDock exact parameter set and motion presets reviewed at `50ce3f9c363000eadbbe2d3fe63dc29e19566fc2`; Qore untouched. Isolated Ludex SDF/Canvas SVG backdrop renderer, RGB dispersion, shared LRU cache, resize-aware map, union prototype, accessible inspector, forced CSS fallback, dual-edge spring nav, preloaded scene transition component. /dev/optical-lab is not available on Vercel Production.
- Chromium actual screenshot comparison: 999 of 25,021 pixels changed by RGB difference threshold >45 when only strength was changed on the same contrast grid. Automated repeat asserts visible differences; this is actual rendered displacement evidence, not proof of perfect Apple material or other browsers. CSS fallback is not refraction.
- 20 unit/SQL/provider/material tests, 12 Chromium E2E tests passing; typecheck/build passing. Lab responsive 390/768/1024/1440, rapid retarget and reduced motion tested. Native Safari/Firefox and mobile devices not yet tested; no WebGL renderer or FPS guarantee.
- Next: integrate into actual app layout and improve live discovery and crossfade. Test other browser engines if available.

## Packages 6 & 8 — reference UI and motion integration checkpoint

- Optical Lab safe commit `3a4465701dc61fdc8c77bb410f330aeef35d102f`. Integrated fluid active indicators into permanent desktop and mobile navigation, dynamic artwork preloading and 550ms crossfade, pointer-light with rAF, controlled card focus/lift, native modal focus restoration, and compact desktop hero to expose the next shelf. Preserved reference palette, Podyum and Best for Me.
- Cloud discovery now queries IGDB rather than static examples; error/empty results are shown explicitly. Demo content labeled; personal art choices flow into hero, cards, detail and Podyum. Historical awards/Best for Me visible in detail, physical copy count uses actual copies, cloud edit confirmation distinguishes a draft from a saved state.
- Typecheck/build PASS, 20 unit/SQL/provider/material tests PASS, 14 Chromium E2E PASS including real grid deformation, rapid nav, modal focus/scroll restore and cloud catalog failure without demo substitution. First browser test run caught an incorrectly nested hook; corrected before this checkpoint and all tests passed on rerun. No production changes.
- Remaining: real Neon isolated branch inspection and migration, live owner login, live save/reload/cross-device, advanced shared-element transitions, more complete relational granularity and sync, final artwork design/3D, real device and native Safari/Edge testing.

## 2026-12-12 · Live Postgres and history

- Neon project `neon-erin-forest` initially had one branch, `main`, and no Ludex tables. Created `ludex-preview` with its own compute. Applied 001–004 with checksums in one transaction on Preview. Confirmed 4 migration rows. Production Neon inspected with read-only SELECT.
- Live Neon acceptance passed: first save, 10 consecutive version updates, stale write rejected, record PATCH, three copies including duplicate physical edition, archive preserves review, play history, awards and Best for Me, unique active Best and rollback. Two independent requests for version zero produced one success and one 40001, with exactly one version-1 row. Test transaction rolled back. One synthetic concurrency identity remains, separate from the app owner. Owner rows: 0.
- The user selected Neon-only testing at this stage. Vercel environment update was rejected by automated review and no secret or config was transferred. The app Preview requires an explicitly configured isolated URL and host, with no shared DB fallback. Production promotion remains subject to review.
- Relational play history, Podyum step persistence, cloud appearance preferences, and last successful provider query in System Health implemented. Unit and isolated PostgreSQL tests: 21 passed.
- Preview app owner authentication and HTTP live save/reload remain pending until the Preview runtime is linked and an owner credential is configured.

## 2026-12-12 · Approved reference layouts and Preview

- Previous safe commit `245c848aa5066536bc9b95916e64528041f5cddb`. Live Neon ledger checksums match all four repository migrations. Live session SQL confirms expiry and revocation with a rolled-back fixture. Main schema read-only check still showed no Ludex schema.
- Discover uses a compact Valhalla feature, five-item art rail, slider and title-led top nav. Podyum has the desktop sidebar, crystal stage, workflow and right-side summary, and a dedicated mobile progression. Detail has a full-screen mobile layout, media / statistics / notes, preserved copies and artwork controls, and the fluid dock. Personal and sample records are labeled separately.
- Assets: [Assassin’s Creed Valhalla on Steam](https://store.steampowered.com/app/2208920/Assassins_Creed_Valhalla/), [RDR2 on Steam](https://store.steampowered.com/app/1174180/Red_Dead_Redemption_2/), [RDR2 promotional key art poster](https://hdqwalls.com/wallpaper/2560x1440/red-dead-redemption-2-poster-key-art-2018). Podyum stage and sample Best for Me art are cropped artwork regions from the approved user design. Final Meshy models are pending.
- Browser runs: real Chromium SVG displacement, Firefox CSS fallback, Chromium Pixel 7 emulation optical renderer, 390/768/1024/1440 widths. Local WebKit could not launch due to missing GTK, Graphene and WOFF2 shared libraries. Native Safari, iOS Safari, Edge and physical mobile devices remain unverified.
- Performance sample: 84 rAF intervals under five rapid artwork changes on headless Chromium. Desktop p95 improved from 33.4 to 16.7 ms after eliminating a redundant blurred layer. Intervals over 24 ms went from 16 to 2. Pixel 7 emulation p95 16.7 ms, zero intervals over 24 ms. Native device FPS is pending measurement.
- Validation: 21 unit/provider/PostgreSQL tests, 16 Chromium E2E, TypeScript and optimized build. Next live step remains attaching the isolated Neon branch to Preview and configuring the owner account privately after approval. Production deployment and production data retain their previous revision.

## Google ve canlı katalog · feature/ludex-revision-1-1

8a9d7c5 üzerine Neon Auth Google ve sabit dal adresi, IGDB ve SteamGridDB için doğrulanmış sahip, ayrı cihaz kaydı, mobil dialog konumlandırması, dinamik sahne ve paylaşımlı optik kart filtreleri eklendi. Google ayarları yalnız bu dalda LUDEX_AUTH_URL, LUDEX_AUTH_ORIGIN, LUDEX_AUTH_COOKIE_SECRET ve LUDEX_GOOGLE_OWNER. Parola aktarımı yapılmadı. SQL bağlantısı olmadan cihaz verileri ludex.owner.library.v1 altında, eski depolama korunuyor. Katalog sınırı bu durumda işlem başına. Derleme başarılı. Kişisel Google onayı ve gerçek telefon doğrulaması yapılmadı. Production için ayrı auth yapılandırılmadan birleştirme yapılmamalı.

## Hesap eşitleme

e3d9f54 sonrasında ayrı Neon bağlantısı kullanıcı onayıyla yalnız feature/ludex-revision-1-1 için Sensitive değişkenlere aktarıldı. Önceki cihaz kaydı kısıtı kaldırıldı. Google oturumunda arşiv okunamazsa yazma kapalıdır. Bekleyen düzenleme yoksa odak, görünürlük ve yeniden bağlantıda daha yeni sunucu sürümü yüklenir. Kişisel Google oturumu kullanıcıya aittir. Production değişmedi.

## Çok kullanıcılı Ludex

1039bc6 üzerine Google oturum kimliğine bağlı ayrı arşivler, hesaba özel taslaklar ve İncelemeler altında isteğe bağlı Topluluk akışı eklendi. Eski sahip arşivi korunur. 005_community.sql yalnız ludex-preview üzerinde uygulandı. Üyeler takma adla gönderi paylaşabilir, beğenebilir ve kendi gönderilerini kaldırabilir. Uygulama derlendi. npm test 22/22 geçti. Gerçek iki ayrı Google oturumu doğrulanmadı. Production değiştirilmedi.

## Google dönüşü ve canlı kurulum

39158d1 ve aynı içerikteki main 987332b temel alındı. Üretim için ayrı Neon Auth alanı, güvenilen gamecol-two.vercel.app adresi, Vercel değişkenleri ve eksik 001–005 migration kayıtları kuruldu. Önizlemeden kullanıcı verisi kopyalanmadı. Giriş sayfasına doğrudan dönen doğrulama isteği SDK tarafından atlanıyordu. Artık /auth/callback kullanılıyor. src/proxy.ts ve src/lib/oauth-return.ts eski dönüşleri de karşılar. scripts/probe-services.mjs yayın öncesinde veritabanı ve Auth dalını doğrular. 23/23 test geçti. Yerel Next sunucusunda sağlayıcı yanıtları simüle edilerek Google yönlendirmesi, oturum çerezi ve /api/auth hesap tanıması doğrulandı. Kişisel Google onayı yapılmadı. Sonraki adım gerçek kullanıcı oturumundan bulut kayıt kontrolü.

## Keşfet • 12 Aralık 2026

feature/ludex-revision-1-1, a840680 sonrası. Canlı 5b8f794 korunuyor. src/lib/discovery.ts ve IGDB istemcisi ziyaret, istek ve oynama sıralarını birleştirir. Yeni çıkış ve yaklaşan oyun rafları bağımsız. API ve sağlayıcı testleri güncellendi. TypeScript ve 25/25 test geçti. Şema ve ortam değişkenleri değişmedi. Sırada Preview IGDB sonucu ve çoklu ekran incelemesi var.

## Gündem ve ekran incelemesi • 12 Aralık 2026

- Dal `feature/ludex-revision-1-1`, önceki güvenli kayıt `034dda4ddde6e6a15c263e63ea03ee328ad8dd8c`. Vercel Preview `dpl_FnifB8SFBPgdpJmRnaAYgYDXCxu7` gerçek IGDB PopScore 1, 2 ve 3 sorgularını doğruladı. 24 gündem oyunu, 20 yeni çıkış, 20 yaklaşan oyun döndü. Bu sayı raf kapasitesidir. Aynı oyun gündem ve tarih raflarında yer alabilir.
- Kaynak https://api-docs.igdb.com/#popularity . Ludex, IGDB ziyaretleri (%50), istek listesine eklemeler (%20) ve oynuyor listesine eklemeler (%30) için sıra puanlarını birleştirir. İlk 35 günde giderek azalan çıkış ağırlığı vardır. Tarih rafları son 45 günü ve gelecek 90 günü kapsar. Önbellek 30 dakika. Oyun adına göre öncelik yoktur.
- src/components/gamecol.tsx vitrin, dokunma ve rafları yönetir. spotlight.tsx, api/artwork ve optical/crossfade-scene yalnız odaktaki oyuna SteamGridDB önerisi getirir, kişisel seçime öncelik verir ve IGDB görseli veya kapağa döner. game-detail, podium ve src/app/composition.css mobil, tablet ve masaüstü düzenlerini günceller.
- Yerel Chromium üzerinde 390, 768, 1024, 1440 pikselde 30 görünüm yakalandı. Örnek oturum ve oyunlar kullanıldı. 768 pikselde ayrıntı taşması giderildi. Yeni hesapta boş devam kartı kaldırıldı. Podyum şablon sayısı düzeltildi. tests/e2e/discovery.spec.ts eklendi. Typecheck, Next üretim derlemesi, npm test 25/25, Playwright 18/18 geçti. Ayrı lint komutu yok.
- Bu aşamada migration ve ortam değişkeni değişikliği yok. Production 5b8f794 korunuyor. Yeni arayüzün gerçek Google oturumunda, fiziksel iOS ve Android cihazlarda, özellikle çok geniş kapaklar ve uzun isimlerle kontrolü bekliyor. Sonraki adım önizleme değerlendirmesi.

## Akıcılık • 13 Aralık 2026

- feature/ludex-revision-1-1 dalında 0ae7e6b üzerine. FluidNav kenarları ayrı yaylarla hareket ederken göstergeyi transform ile uzatır. Sabit hedef boyutu kullanıldığı için her karede Canvas haritası hesaplanmaz. Kaydırırken optik navigasyon daha hafif bir yüzeye geçer. Gamecol, collection dışında koleksiyon arama ve sıralaması çalıştırmaz.
- Next üretim derlemesi ve 18/18 Chromium testi geçti. Önceki 180 oyunlu 390 × 844 yerel senaryoda ikinci çizim çağrısına kadar üç denemenin ortanca süresi 342 ms. Gerçek telefon ölçümü yok. Migration veya ortam değişikliği yok. Sonraki adım Koleksiyonum paneli ve aynı senaryonun tekrarı. Production 5b8f794 korunuyor.

## Koleksiyonum • 13 Aralık 2026

- Dal `feature/ludex-revision-1-1`, önceki güvenli kayıt `d353a90a8e0d149e538f3b84b4c38a858f1ad362` Vercel Preview üzerinde hazır. Keşfet başlangıç ekranı. Mobilde Günlük ikinci, Podyum üçüncü ve Koleksiyonum dördüncü sırada. Manuel sıralama panelin içinden ve eski bağlantısından kullanılabilir.
- src/components/collection.tsx ve src/app/collection.css kart, liste, puan, platform ve kopya kısayollarını yönetiyor. src/lib/collection.ts aynı kopyada platform ve sahiplik koşullarını birlikte sınar. Platform sayacı benzersiz oyunları sayar. Sahiplik sayacı aynı oyundaki farklı kopyaları da sayar. Ortalama, puanı olan oyunlar üzerinden hesaplanır. Mevcut arşiv ve eski kayıtların sahiplik bilgileri korunuyor.
- İlk açılışta 18 kart yükleniyor. Arama ve filtreleme bütün arşivde çalışıyor. 390 × 844 yerel Chromium ölçümü için scripts/bench-collection.cjs içinde tekrarlanabilir 180 oyunluk senaryo bulunuyor. Dokuz görselin tekrarlandığı üç koşuda, programatik sekme tıklamasından iki requestAnimationFrame çağrısına kadar ölçülen süreler önce 797, 211, 342 ms, ilk panel sürümünde 130, 69, 106 ms. Geçiş sırasında kaydedilen Canvas kodlama çağrıları 4/2/1 ve 0/0/0. Bunlar kullanıcı cihazı veya ağ ölçümü değildir.
- 320, 390, 768, 1024 ve 1440 pikselde ızgara, liste ve filtre görünümleri yerel verilerle karşılaştırıldı. Sayfa düzeyinde yatay taşma saptanmadı. Next build, typecheck, değişen dosyalarda Prettier kontrolü ve 27/27 test geçti. Yeni testler tests/collection.test.ts ve tests/e2e/collection.spec.ts içinde.
- Migration, ortam değişkeni, Production verisi ve Google giriş akışı değiştirilmedi. Sonraki adım sabit Preview adresinde mobil cihazla kaydırma ve sekme geçişini değerlendirmek.
- Arama alanının searchbox rolüyle uyumlu test güncellendi. Son tam Playwright Chromium koşusunda 20/20 test geçti.

## Katalog sunumu • 13 Aralık 2026

- Dal `feature/ludex-revision-1-1`, önceki kayıt 816fb23. Production 6823cdc aynı kaynak ağacında. Ticari ortaklıklar için atıf bilgisi https://api-docs.igdb.com/#business-related-faq adresindeki 1, 4 ve 6. sorularda yer alıyor. Para kazanma veya ortaklık durumunda geçerli sözleşmeyi yeniden kontrol et.
- Katalog adı arama, vitrin, detaylar, eşleştirme, görsel seçimi, hata ve sağlık metinlerinden kaldırıldı. Teknik hata kodları, veri kaynağı ve kişisel puandan ayrı oyuncu puanı korundu. Yeni Chromium testi başlık, erişilebilir adlar ve hata görünümünü de denetliyor. Typecheck, build ve tests/e2e/catalog-copy.spec.ts geçti. Migration ve ortam değişikliği yok. Sıradaki iş sahne, cam kenarları ve ışık düzeni.

## Sahne ve yansımalar • 13 Aralık 2026

- Aktif dal `feature/ludex-revision-1-1`, son güvenli kayıt `5282319`. Sabit önizleme https://gamecol-git-feature-ludex-revision-1-1-batu-d0f9.vercel.app/?view=podium . Production `6823cdc` üzerinde kaldı. Migration, ortam değişkenleri, katalog bağlantısı ve kullanıcı arşivi değişmedi.
- `src/lib/award-assets.ts` ve `public/awards` içinde kristal sahne ve burgonya Best for Me görselleri. İki WebP toplam 233440 bayt. Statik sahneler, kategori ödüllerinde gümüş renk işlemi var. Nihai GLB bekleniyor.
- `podium.tsx`, `game-detail.tsx`, `collection.tsx`, `glass-light.ts` ve `lighting.css` ile sahne kadrajı, kategoriye uygun kupa, adımlar arası kaydırma, arka plan geçişi, camda yönlü ışık ve koleksiyon özetinde optik yüzey. Her karta sürekli çalışan bir filtre eklenmedi.
- Yerel Chromium ekran görüntülerinde 390, 768, 1024, 1440 px Keşfet, Koleksiyon, oyun detayı, Podyum ve Best for Me karşılaştırıldı. Mobil ve masaüstü tören adımları da incelendi. Veriler test amaçlı. İlk Playwright koşusunda katalog puanı yüklenirken 5 saniyelik bekleme doldu (20/21). `tests/e2e/catalog-copy.spec.ts` artık katalog yanıtından sonra puanı kontrol ediyor.
- Son tam koşu Playwright Chromium 21/21 geçti. npm test 27/27, typecheck, değişen kodda Prettier ve Next production build geçti. Sonraki adım Preview üzerinde gerçek telefonla kaydırma, parlaklık ve kontrast değerlendirmesi. Bu turda gerçek cihaz kare hızı ölçülmedi.

### P0 Audit design baseline and pin independent references · 14 Aralık 2026

Dal feature/ludex-revision-1-1, önceki güvenli kayıt 6956a00. docs/design/AUDIT.md, scripts/design-audit.cjs ve scripts/design-sources.sh. Referans sürümleri doğrulandı. 64 Chromium karesi alındı. Production ve servisler değişmedi. Sırada temel bileşen örneği var.

### P1 Establish shared typography geometry and controls · 14 Aralık 2026

Önceki c9da9ee. foundation.css ve korumalı /dev/foundation örneği, AGENTS.md, docs/design. Next build ve diyalog açma kontrolü geçti. Örnekte dar menü ikonlara çevrildi. Önceki renk, buton ve ağ fontu tanımları kaldırıldı. Ortak kabuk sırada.

### P2 Keep one navigation order and viewport anchor across sections · 14 Aralık 2026

Önceki 114e2d1. gamecol, FluidNav tüketicileri ve temel stiller. Bölüme göre değişen menü, çift arama ve eski sabitleme kuralları kaldırıldı. İlk testte kalan relative kuralı alt çubuğu sayfanın sonuna kaydırdı. Kaynak kural kaldırıldı, kalıcı konum ve odak testleri 5/5 geçti. Sırada vitrin ve raflar.

### P3 Reframe discovery and remove per-cover optical filters · 14 Aralık 2026

Önceki 6f1f306. gamecol ve composition. Raflardaki lens ve gereksiz tanıtım şeridi kaldırıldı. Yatay medyada portre yedeği artık oranını koruyor. Next build ve 3/3 keşif, katalog ve tablet testi geçti. Sırada koleksiyon ve oyun detayı.

### P4 Compact inventory and keep game controls reachable in one dialog · 14 Aralık 2026

Önceki f2aae1f. collection.tsx, game-detail.tsx ve ortak form kuralları. Koleksiyon vitrini ile özet merceği kaldırıldı. Platform ve baskı, filtreler ve kopya bağlantıları korundu. Yerleşik modalın odak koruması ve URL davranışı sebebiyle rota değişmedi. Oyun künyesi kontrollü zemin üzerinde. Build ve 12/12 Chromium testi geçti. İlk karşılaştırma sonrası arama satırı düzeltildi. Sırada Podyum.

### P5 Place ceremony and permanent Best for Me inside the shared shell · 14 Aralık 2026

Önceki 0a21181. podium.tsx ve tören stilleri. Sahne ve ilerleme üstte, ilk beş kategori ızgarada. Tümü ile tam ızgaraya ulaşılır. Aday yokken yönlendirme var. Örnek kazanan kaldırıldı. İlk kategori 390 px ölçümünde y=903 yerine 544. Build ve 11/11 Chromium testi geçti. Masaüstü kupası tam kadraja alındı. Sırada incelemeler.

### P6 Give reviews a readable column and direct editing path · 14 Aralık 2026

Önceki 91e7b6c. Reviews artık bağımsız bir içerik bileşeni. Tam sayfa atmosfer, büyük başlık ve tekrarlar kaldırıldı. Arşiv geçmişi, spoiler ve Topluluk korundu. Editör ve taslak testleri 4/4, Next build geçti. Sırada hareket ve malzeme kontrolü.

### P7 Consolidate motion tokens and remove competing material rules · 14 Aralık 2026

Önceki d4dd154. lighting.css kaldırıldı. Işık yalnızca ilgili sahnelerde, menü ölçümü gerçek düğmelere bağlı. Basış ve geçiş değerleri motion.ts üzerinden geliyor. Optik ve gezinme testleri 5/5. 180 kayıtlı yerel 390 px denemesinde 3 geçişte 0 yeni harita, kaydırma p95 yaklaşık 17 ms. Gerçek cihaz ölçümü yok. Sırada karşılaştırmalı kabul ve Preview denetimi.

### P8 Validate adaptive screens and fix optical navigation under zoom · 14 Aralık 2026

Aktif dal feature/ludex-revision-1-1. Önceki güvenli kaynak cca125d ve aynı ağaçla birleştirilen 0687955 (Production). P8 bu başlığın eklendiği commit. Opak dock, optik harita temizliği, aktif mercek koordinatları, küçük ekran kontrolleri ve klavye geri dönüşü düzenlendi. tests/e2e/foundation.spec.ts eklendi. Typecheck, build, değişen dosyalarda Prettier, Node 27/27 ve Chromium 30/30 geçti. Üç motorda 160 kare, sekiz ekran boyutu, sıfır belge taşması. Lint betiği yok. [Ölçümler ve sınırlar](design/VALIDATION.md). API, kimlik doğrulama, ortam değişkeni veya migration değişikliği yok. Yeni ortam değişkeni gerekmiyor. [Dal önizlemesi](https://gamecol-git-feature-ludex-revision-1-1-batu-d0f9.vercel.app/). Sonraki adım gerçek telefon kontrolü ve kullanıcı görsel onayı. P8 için Production yayını yapılmadı.

### A Separate tracking from verified copies · 15 Aralık 2026

feature/ludex-revision-1-1 • Önceki f1f4a85. Neon ana dal anlık yedeği ludex-pre-catalog-main-20261215, alt dal için işlemcisiz archive-preview-20261215 hazır. Migration yok. Yeni kayıt ve son kopyanın kaldırılması artık dijital kopya üretmiyor. Eski alanları raporlayan salt okunur denetim eklendi. model, collection, game-detail, play-sessions. Typecheck ve Node 29/29. Önceki 27 testten iki eski örnek artık açık seçim içeriyor. Sonraki adım katalog profilleri.

### B Load versioned catalog details and edition data on demand · 15 Aralık 2026

Önceki 8131b89. Arama özeti, detay ve vitrin ayrıldı. Aynı sorgular birleşiyor. Süreler ve doğrulanmış baskılar multiquery ile alınıyor. Çıkış kesinliği, türler ve kimlikler korunuyor. Eski hesap snapshot'ı daha yeni detayın önüne geçemiyor. 005 zaten ortak metadata üzerine yazmayı durdurmuş. Hesap bazlı JSON alanlarında migration gerekmiyor. Typecheck ve 31/31 Node testi geçti. Sırada ortak hızlı ekleme ve Preview katalog kontrolü.

### B1 Use the release region field in expanded game queries · 15 Aralık 2026

Önceki 1bead62. Preview gerçek katalog denemesinde süre servisi 9 gönderim döndürdü, detay ise özete düştü. Resmî release_date_regions şemasındaki region alanı kullanıldı. Typecheck ve iki katalog testi geçti. Yeniden canlı doğrulama sırada.

### C Confirm quick adds with a searchable release picker · 15 Aralık 2026

Önceki 9fb79f7. Canlı Preview tam künye, iki çıkış ve dokuz süre gönderimiyle doğrulandı. Eskiden doğrudan kayıt açan kart, arama ve detay ortak onay ekranına bağlandı. Takip, durum, platform ve baskı ayrı. micro.css, quick-add, MICRO-INTERACTIONS.md, geriye uyumlu kopya alanları. Node 31/31, TypeScript, build ve iki Chromium hızlı ekleme testi geçti. Sırada envanter, detay ve Preview örneklem sonuçları.

### B2 Cross-check editions using direct version parent links · 15 Aralık 2026

Önceki d0dc278. Preview örnekleminde 16 tam künye ve 12 süre sayacı, ilk sürüm ilişkisinde sıfır baskı. Aynı multiquery içine doğrudan üst oyun kimliğiyle ikinci doğrulama eklendi. Sağlayıcı ve katalog testleri geçti. Başlık benzerliği üzerinden otomatik birleştirme yok.

### D Present game identity, personal experience and copy inventory separately · 15 Aralık 2026

Önceki c5a8f8e. Canlı örneklem 16 tam künye, 12 süre sayacı ve 8 oyunda 27 baskı. Örneklem betiği derlemeden çıkarıldı. Oyun detayı, katalog künyesi, hassas puan, ilişkili oyunlar ve ayrı envanter editörü eklendi. Eski kayıt kullanıcı onayına kadar ayrı. 320 px kontrolünde üst üste binen kapatma düğmesi düzeltildi. Typecheck, build, Node 31/31 ve Chromium 15/15. Sırada uçtan uca denetim ve karşılaştırma.

### E Verify release integrity and add opt-in catalog comparison · 15 Aralık 2026

Önceki güvenli commit ddfba04. Ayarlar, katalog karşılaştırması, seçiciler ve diyaloglar güncellendi. tests/catalog-roundtrip ve e2e/intelligence ile 18 kontrollü oyun doğrulandı. 32/32 Node, 35/35 Chromium, typecheck, build, Prettier ve dört genişlikte görsel denetim geçti. docs/design/CATALOG-QA.md geri dönüş ve birleştirme prosedürünü içeriyor. Yeni migration yok. Production f1f4a85 korundu. Sırada Preview değerlendirmesi ve kullanıcı onayı var.

### A Simplify discovery posters and preserve source proportions · 15 Aralık 2026

Keşfet rafı 3/4 çerçeve içinde kırpmasız kapak, başlık ve tek hızlı işlem kullanır. Tarih yalnız ilgili rafta. Typecheck geçti. Karşılaştırma tabanı bca1b00.

### B Confine atmosphere to the feature and remove hover repaint · 15 Aralık 2026

Raf gezinmesi arka plan indirmiyor. Galeri nötr, ilerleme çizgisi ince. Typecheck geçti.

### C Adapt detail to available artwork and shorten the path to the summary · 15 Aralık 2026

Dar veya düşük çözünürlüklü sahnede kapak düzeni, tek sıra süreler ve sade sekmeler. Build ve 42 Node testi geçti. 390 genişlikte ilk özet 658 → 556.

### D Quiet hover feedback and move favorites beside titles · 15 Aralık 2026

Puan düzenleme kapakta kaldı. Favori başlık yanında. Hareket tercihi hover üzerinde geçerli. Mevcut ses motoru korundu. Typecheck geçti.

## Brand Identity & Asset Registry (2026-12-15)

- [x] Package A — Brand audit: docs/design/BRAND.md. Before screenshots of collection, copies, picker and facts at 390 and 1440.
- [x] Package B — Registry, /api/brands, BrandIcon, unit tests (49/49)
- [x] Package C — Platform picker, collection filter and card, copies list carry IDs-first platform identity. No repeated monograms; fixed boxes with a safe area. e2e 54/54.
- [x] Package D — Release platforms, developer and publisher logos from IGDB, store links named from catalogue URLs.
- [x] Package E — Unit 49/49, e2e 55/55 on a production build. Real IGDB logos not visible from this environment: verify on Preview.
- [x] Follow-up (owner verified all logos, 2026-12-15) — stores marked `verified`; mono Simple Icons marks for all ten stores; neutral plate removed so logos sit directly on the surface. Unit 49/49, e2e 55/55.
- [x] Follow-up 2 (owner request, 2026-12-15) — a shown logo replaces the name (kept as sr-only label and tooltip); larger, metadata-sized logos; per-model platform marks only (Xbox/old Nintendo/SEGA use IGDB per-model logos); IGDB rasters back on a light tile for contrast; stores as brand-colour app tiles above the credits. Unit 50/50, e2e 55/55.
- [x] Follow-up 3 (owner request, 2026-12-15) — many-platform games: release platforms move to their own equal-cell grid sorted by family and generation; several companies stack one per line. Unit 50/50, e2e 55/55.

## Discovery Engine 2.0 (2026-12-15)

Before (ölçüldü, kod üzerinden): 3 canlı raf (gündem ≤24, yeni ≤20, yakında ≤20), sabit 45/90 günlük pencereler, vitrin 5, Devam Et 5, `hasMore: false`, boş arama = gündem, kişiselleştirme yok, tür/tema gezintisi yok, tekrar ayıklama yok.

- [x] Package A — Catalog Foundation. Taksonomi (IGDB'den, Türkçe etiketler), kimlik tabanlı katalog sorgusu ve daraltma, 39 raflık kayıt, orkestratör (multiquery, raf durumları, bellek + isteğe bağlı Neon önbelleği, migration 006), kalite (kanonik tekrar, seri çeşitliliği, tekrar sınırı), `/api/discover`, `/api/catalog`, `/api/games?browse=1`. Arayüz: rafların "Tümünü gör" sayfası (sayfalama, geri, kaydırma konumu), "Kataloğu keşfet" girişleri ve filtrelenebilir katalog. Unit 64/64, e2e 56/56. Bilinen: IGDB bu ortamdan erişilemiyor; alan adları resmi belgelere göre, sahte sağlayıcıyla doğrulandı. `events`, `language_supports`, `game_time_to_beats` alanları Preview'da gerçek veriyle kontrol edilmeli. Migration 006 uygulanmadı (isteğe bağlı).
- [x] Package B — Live shelves on the v2 feed. Ana sayfa `/api/discover?shelves=` ile iki partide yükleniyor; 11 raf + katalog girişi, haftalık deterministik seçki ve dönem rotasyonu, puan raflarında sıra numarası, tarih hassasiyeti etiketleri (`date_format` desteği), arşivdeki oyunları gizleyen raflar, sayfa genelinde tekrar sınırı. Eski v1 akışı yalnız geriye uyumluluk için duruyor. Unit 67/67, e2e 56/56. Bilinen: "Yeniden gündemde" geçmiş veri olmadığı için kapalı; gerçek raf doluluğu Preview'da ölçülecek.
- [x] Package C — Personal discovery. Zevk profili tarayıcıda; sunucuya yalnız katalog kimlikleri ve tür/tema adları (strict şema); `POST /api/discover/personal` iki IGDB isteği, paylaşımlı önbellek yok. Ağırlıklar 30/25/15/15/10/5, eksik sinyalde yeniden normalizasyon, açıklama eşiği, tek oyun baskınlığı yok. 7 kişisel raf; ana sayfada "Sana özel" + çipler. Soğuk başlangıçta hiç kişisel raf yok. Ana sayfa brief düzenine indirildi (10 bölüm). Unit 77/77 (A–F kullanıcıları), e2e 57/57. Bilinen: "Favorilerine benzer" IGDB benzerlik kaydı yalnız ayrıntısı çekilmiş oyunlarda var; diğerlerinde tür/tema örtüşmesi kullanılıyor.
- [x] Package D/E — Editorial and events. Veri destekli seçkiler, süre rafları (IGDB ana hikâye süresi), Bayesçi gizli cevherler, on yıllar ve platform klasikleri (Xbox, X360, PS2, Nintendo, 2010 öncesi PC) kayıtta; "Tüm raflar" kütüphanesi (38 genel + 7 kişisel = 45 kategori); IGDB etkinlik görünümü (tarih, oyunlar, https bağlantılar, video; ödül çıkarımı yok). Unit 77/77, e2e 58/58. Bilinen: `events` alan adları resmî belgeye göre; Preview'da gerçek kayıtla kontrol edilmeli. Seri girişi kişisel "Seriyi tamamla" ve katalog seri filtresiyle; seri sayfası ayrı yok.
- [x] Package F/G — Composition, QA, metrics. Vitrin bir editoryal seçkiyi de alıyor; "feature" rafları vitrin profiliyle yükleniyor; eyebrow raflarında ölçüt notu; sayfa genelinde aynı oyun en çok bir kez tekrar (taban 6); mobilde "Tümünü gör" artık kırılmıyor. `scripts/discovery-metrics.ts` ölçüm tablosu ve önce/sonra karşılaştırması `docs/discovery/VALIDATION.md`'de. Unit 77/77, typecheck temiz, build OK, e2e 58/58. Bilinen: gecikme ölçülmedi (IGDB bu ortamdan erişilemiyor); gerçek raf doluluğu ve alan adları Preview'da doğrulanmalı; migration 006 uygulanmadı.

### 01 Audit Design Engine baseline · 16 Aralık 2026

feature/ludex-revision-1-1, ana dal 913859e. Build geçti. 48 başlangıç görüntüsü ve taşma ölçümleri alındı. docs/design/ENGINE.md. Sırada ortak ölçüler.

### 02 Centralize spatial roles and interaction geometry · 16 Aralık 2026

Foundation ve globals içindeki ortak roller, filtre, sekme ve giriş ölçüleri birleştirildi. Prettier ve diff denetimi geçti. Sırada optik marka yuvaları.

### 03 Align toolbars and normalize visible brand bounds · 16 Aralık 2026

Logolar aynı bağlamda sabit yuva kullanır. Saydam sınırlar en çok 192 pikselde ölçülür, CORS engelinde kaynak boyutuna dönülür. Marka denetimi 9/9. Yeni varlık ya da veri yazımı yok.

### 04 Render shared edge-to-edge covers and protect unusual proportions · 16 Aralık 2026

CoverArt ortak 3/4 çerçevede kenar başına en fazla yüzde üç kırpıyor. Diğer oranlarda tüm resim korunuyor ve kenarlar aynı görselle doluyor. Typecheck geçti.
### 05 Align collection controls and shelf captions · 16 Aralık 2026

Koleksiyon kartlarında başlık satırları ve kopya erişimi hizalandı. 320–768 dokunmatik görünümde beş öğe 44 px, 1024–1920 fareli görünümde 40 px ölçüldü. Build geçti. Önceki 62 px sıralama sorunu giderildi.

### 06 Recompose the game overview with comparison bars and linked shelves · 16 Aralık 2026

Önce özet ve medya, ardından gerçek tahminlerle orantılı süreler, seri ve benzer oyunlar, künye. Kapaklı raflar yüklenmiş Discovery ve arşiv havuzunu kullanır. Havuz dışındaki ilişkiler metinle açılabilir. Yeni sorgu veya şema değişikliği yok. Typecheck geçti.

### 07 Compose personal ratings, journey and journal · 16 Aralık 2026

Deneyimim mevcut taslağı kullanıyor. Kişisel puan, yolculuk, not, spoiler, inceleme ve oturumlar korunuyor. Günlükte 320 px taşma 7 → 0. İlk Chromium turu 58/58. Son Türkçe tarih ve puan gösterimi tekrar sınanacak.

### 08 Unify supporting surfaces, status notices and dialog navigation · 16 Aralık 2026

Arama, ayarlar, istatistik, boş durumlar ve bildirimler ortak ölçülere bağlandı. Kaydırırken başlık altından metin görünmesi düzeltildi. Next build geçti. Sekiz genişlik ve regresyon testleri sırada.

### 09 Exercise journal integrity, brand alignment and responsive portfolio · 16 Aralık 2026

Node 78/78, Chromium 63/63, TypeScript, Next build ve Prettier geçti. İlk kayıt testinde test verisi her yüklemede yerel arşivi sıfırlıyordu. Yalnız ilk açılışta kurulumla tekrar doğrulandı. Karşılaştırma 96 görsel, altı yüzey, sekiz genişlik. Canlı kullanıcı verisine yazma yok.

## Topluluk (2026-12-16)

İncelemeler bölümü Topluluk sosyal ağına dönüştü. Akış, Takip ve Profilim sekmeleri; oyuncu arama; profil sayfasında istatistik, Best for Me, Gönderiler, Koleksiyon, Puanlar ve Podyum. Puanlar, koleksiyon eklemeleri ve Best for Me seçimi kayıttan sonra otomatik gönderi olur; üye isterse kendi gönderisini yazar, oyun etiketler, beğenir, yorum yapar, takip eder. Kişisel incelemeler Profilim › İncelemeler'de, paylaşılmadan.

Veri: migration 007 (ekleyici), `/api/community` okuma ve eylemler, `/api/library` kaydından sonra `after()` ile etkinlik. Doğrulama: Node testleri (PGlite ile tüm migration'lar ve sosyal SQL), TypeScript, Next build, Chromium e2e (yeni community.spec dahil; drafts, app, reviews, sound, shell, optical, foundation testleri yeni gezinme adına güncellendi). 320–1920 px ekran görüntüleri sahte API ile alındı. Migration 007 henüz hiçbir veritabanına uygulanmadı; Preview'da gerçek iki hesapla doğrulama ve Production yayını onay bekliyor.


### Protect private social fields and retain posts on failed deletion · 16 Aralık 2026

feature/ludex-revision-1-1 · main c6506e2. Başlangıç Chromium 3/3. Typecheck ve community.test.ts 4/4 geçti. Yeni hesapta paylaşım isteğe bağlı. Migration değişmedi. Sırada akış ve vitrin.

### Build responsive social stream and visual game picker · 16 Aralık 2026

Herkes ve Takip, bağlamsal silme, katalog kimliği ile oyun açma, görsel etiketleme. Typecheck, production build ve yerel Chromium topluluk 3/3 başarılı. Sırada profil.

### Introduce cinematic player showcases and optional game artwork preferences · 16 Aralık 2026

Genel bakış, favoriler, Podyum, türler ve gerçek paylaşımlardan oyun keşfi. 008_showcase.sql PGlite ortamında tekrar çalıştı. Önceki SQL dosyaları değişmedi. Build ve 82 test geçti. Chromium API fixture ile 6/6, 390, 768 ve 1440 px. Neon ludex-preview üzerinde profiles tablosu bulunmadı. Canlı ortam değişmedi.

### Add post detail and isolate artwork fixtures across accounts · 16 Aralık 2026

Profil ve gönderi ayrıntıları, portre görseller, boş akış ve silme hatası kontrolleri. Önceki tam koşularda ortak katalog görseli testler arasında değişti. Kopyalama düzeltmesi ve regresyon testi eklendi. 83/83, build ve biçim kontrolü geçti. ludex-preview-before-008 ve main-before-008 yedekleri doğrulandı. Preview 006–008, Production 008 uygulandı. Her iki ortamda 8 checksum, 3 tablo, 3 sütun, akış ve arama doğrulandı. Gönderi sayıları sabit. Geri dönüş gerekirse ilgili ortamın yedeği ve sonrasındaki yazmalar karşılaştırılmalı.

### Gizli hesap, takip istekleri ve bildirimler · 16 Aralık 2026

Gizli hesap yalnız onaylı takipçilere açılır; takip isteği, onay/silme, beğeni, yorum ve takip bildirimleri; zil, bildirim listesi, tek gönderi görünümü ve gezinmede okunmamış noktası. Migration 009 ekleyici, PGlite'ta tüm migration'larla sınandı. Node 84/84, TypeScript, build ve Chromium 74/74 (yeni community-privacy.spec dahil) geçti. Yeni profil varsayılanı herkese açık olarak değiştirildi; ilgili e2e beklentisi güncellendi. Migration 009 hiçbir veritabanına uygulanmadı.


### Queue encrypted Web Push for opted-in Ludex devices · 16 Aralık 2026

PR #26 tabanlı. Abonelikler cihaz bazında, bildirim içeriği genel, izin sadece düğmede. 010 PGlite üzerinde iki kez uygulandı. Typecheck ve Topluluk 8/8 geçti. Gerçek cihaz izni henüz denenmedi.

### Choose and frame square artwork for manual and automatic game posts · 16 Aralık 2026

Manuel gönderi ve otomatik ekleme, puan, Best for Me görselleri, kare metin ve toplu ekleme. Kaydedilen görsel tercihi ilgili oyun ve olayla sınırlandı. Preview 010 ve yedeği doğrulandı. Build, 87 test ve kadraj öncesi Chromium 77/77 başarılı. Cihaz testi izin ve abonelik için tarayıcı taklidi kullandı. Gerçek uç noktaya bildirim gönderilmedi.
