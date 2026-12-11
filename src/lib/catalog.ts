import { Game, Library, newEntry } from "./model";
const art = (app: number, file: string) =>
  `https://cdn.akamai.steamstatic.com/steam/apps/${app}/${file}`;
function game(
  id: string,
  title: string,
  app: number,
  year: number,
  genre: string,
  developer: string,
  color: string,
  summary: string,
  platforms = ["Xbox Series X|S", "PC"],
): Game {
  return {
    id,
    title,
    year,
    genre,
    developer,
    color,
    summary,
    platforms,
    cover: `/art/${id.replace("demo-", "")}-cover.webp`,
    hero: `/art/${id.replace("demo-", "")}-hero.webp`,
    ...(["demo-ori", "demo-rdr2", "demo-cyberpunk", "demo-outer"].includes(id)
      ? { logo: `/art/${id.replace("demo-", "")}-logo.webp` }
      : {}),
    screenshots: [],
  };
}
// Editorial demo catalog. Steam asset IDs are not IGDB IDs. No fabricated community ratings.
export const catalog: Game[] = [
  game(
    "demo-ori",
    "Ori and the Will of the Wisps",
    1057090,
    2020,
    "Platform • Macera",
    "Moon Studios",
    "#71d9ee",
    "Küçük bir ruh, kocaman bir dünya. Işıkla örülmüş ormanlarda kaybol, unutulmaz bir dostluğun izini sür ve her köşesinde yeni bir sır saklayan Niwen’i keşfet.",
  ),
  game(
    "demo-rdr2",
    "Red Dead Redemption 2",
    1174180,
    2018,
    "Açık dünya • Macera",
    "Rockstar Games",
    "#ed6b49",
    "Arthur Morgan ve Van der Linde çetesinin hikâyesinde, değişen bir dünyanın kıyısında kendi yolunu bul. Uçsuz bucaksız doğa ve küçük karşılaşmalarla yaşayan bir dünya.",
    ["Xbox One", "PlayStation 4", "PC"],
  ),
  game(
    "demo-cyberpunk",
    "Cyberpunk 2077",
    1091500,
    2020,
    "RPG • Açık dünya",
    "CD PROJEKT RED",
    "#e6d65a",
    "Night City’nin neon sokaklarında kendi hikâyeni yaz. Seçimlerin, ilişkilerin ve peşinden gittiğin hayaller şehrin geleceğiyle kesişiyor.",
    ["Xbox Series X|S", "PlayStation 5", "PC"],
  ),
  game(
    "demo-hollow",
    "Hollow Knight",
    367520,
    2017,
    "Metroidvania • Bağımsız",
    "Team Cherry",
    "#9aa6eb",
    "Unutulmuş bir krallığın derinliklerine in. Elle çizilmiş mağaralar, tuhaf dostlar ve ustalık isteyen karşılaşmalar seni bekliyor.",
    ["Xbox One", "Nintendo Switch", "PlayStation 4", "PC"],
  ),
  game(
    "demo-forza",
    "Forza Horizon 5",
    1551360,
    2021,
    "Yarış • Açık dünya",
    "Playground Games",
    "#f097bf",
    "Meksika’nın renkli yollarında yeni bir rota çiz. Çölden yağmur ormanlarına uzanan açık dünyada, yolculuğun ritmini sen belirle.",
  ),
  game(
    "demo-elden",
    "Elden Ring",
    1245620,
    2022,
    "Aksiyon RPG",
    "FromSoftware",
    "#d9b77a",
    "Aradaki Topraklar’ın harabeleri, kaleleri ve gizemleri arasında kendi yolunu keşfet. Her yeni ufuk, yeni bir meydan okuma.",
    ["Xbox Series X|S", "PlayStation 5", "PC"],
  ),
  game(
    "demo-hades",
    "Hades",
    1145360,
    2020,
    "Roguelike • Bağımsız",
    "Supergiant Games",
    "#e17d70",
    "Yeraltı dünyasından kaçmaya çalışan Zagreus’a katıl. Her deneme yeni bir hikâye, her karşılaşma başka bir bağ.",
    ["Xbox Series X|S", "Nintendo Switch", "PlayStation 5", "PC"],
  ),
  game(
    "demo-halo",
    "Halo Infinite",
    1240440,
    2021,
    "FPS • Bilim kurgu",
    "343 Industries",
    "#8cbfa5",
    "Master Chief’in zırhını kuşan ve Zeta Halo’nun geniş manzaralarında insanlığın geleceği için mücadele et.",
  ),
  game(
    "demo-outer",
    "Outer Wilds",
    753640,
    2019,
    "Keşif • Bağımsız",
    "Mobius Digital",
    "#ecae65",
    "Merakın pusulan olsun. El yapımı bir güneş sisteminde, eski bir uygarlığın izlerini takip ederek evrenin sırlarını keşfet.",
    ["Xbox One", "PlayStation 4", "Nintendo Switch", "PC"],
  ),
  game(
    "demo-stray",
    "Stray",
    1332010,
    2022,
    "Macera • Bağımsız",
    "BlueTwelve Studio",
    "#eda263",
    "Kayıp bir kedi olarak, unutulmuş bir siber şehrin sokaklarını ve çatılarını keşfet. Eve dönüş yolunda beklenmedik dostlar edin.",
    ["Xbox Series X|S", "PlayStation 5", "PC"],
  ),
  game(
    "demo-stardew",
    "Stardew Valley",
    413150,
    2016,
    "Yaşam simülasyonu • Bağımsız",
    "ConcernedApe",
    "#99cf88",
    "Eski bir çiftlik, yeni bir başlangıç. Toprağı işle, kasabalılarla tanış ve Pelican Town’da kendi küçük dünyanı kur.",
    ["Xbox One", "Nintendo Switch", "PlayStation 4", "PC"],
  ),
  game(
    "demo-ratchet",
    "Ratchet & Clank: Rift Apart",
    1895880,
    2021,
    "Aksiyon • Macera",
    "Insomniac Games",
    "#c69dec",
    "Boyutlar arasında atla, farklı dünyalarda yeni dostlarla tanış ve renkli bir galaktik maceranın parçası ol.",
    ["PlayStation 5", "PC"],
  ),
];
export function demoLibrary(): Library {
  const entries = catalog
    .slice(0, 8)
    .map((g, i) => ({
      ...newEntry(
        g,
        (
          [
            "playing",
            "completed",
            "backlog",
            "completed",
            "playing",
            "backlog",
            "completed",
            "paused",
          ] as const
        )[i],
      ),
      hours: [12, 86, 0, 35, 24, 0, 28, 8][i],
      rating: [9.5, 10, null, 9, null, null, 9.2, null][i],
      favorite: i === 0 || i === 1,
      review:
        i === 1
          ? "Dünyası, küçük detayları ve hikâyesiyle uzun süre aklımda kalan bir yolculuk."
          : "",
      updatedAt: "2026-01-01T12:00:00.000Z",
    }));
  return {
    schemaVersion: 1,
    entries,
    ranking: entries.map((e) => e.game.id),
    awards: [
      {
        id: "demo-award-1",
        title: "En iyi atmosfer",
        year: 2026,
        gameId: "demo-ori",
      },
      {
        id: "demo-award-2",
        title: "Unutulmaz hikâye",
        year: 2026,
        gameId: "demo-rdr2",
      },
    ],
  };
}
