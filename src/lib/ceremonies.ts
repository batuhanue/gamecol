import { Ceremony, CeremonyCategory, Library, librarySchema } from "./model";
export const categoryTemplates = [
  "Yılın Oyunu",
  "En İyi Hikâye",
  "En İyi Sanat Yönetimi",
  "En İyi Müzik",
  "En İyi Ses Tasarımı",
  "En İyi Oynanış",
  "En İyi Açık Dünya",
  "En İyi Atmosfer",
  "En Duygusal Oyun",
  "En İyi Bağımsız Oyun",
  "En Unutulmaz Deneyim",
  "En Büyük Sürpriz",
  "En Güçlü Nostalji",
  "En İyi Karakter",
  "En Huzur Verici Oyun",
];
export function createCategory(
  title: string,
  type: "goty" | "category" = "category",
): CeremonyCategory {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    type,
    nominees: [],
    criteria: [],
    evaluations: [],
    notes: "",
    winner: null,
    reason: "",
    sealedAt: null,
    revisions: [],
  };
}
export function createCeremony(year: number): Ceremony {
  return {
    id: crypto.randomUUID(),
    year,
    categories: categoryTemplates.map((t, i) =>
      createCategory(t, i === 0 ? "goty" : "category"),
    ),
    stage: "nomination",
    currentCategory: null,
  };
}
export function setCeremony(library: Library, ceremony: Ceremony): Library {
  return librarySchema.parse({
    ...library,
    ceremonies: [
      ...library.ceremonies.filter((c) => c.id !== ceremony.id),
      ceremony,
    ],
  });
}
export function nominate(
  category: CeremonyCategory,
  gameId: string,
): CeremonyCategory {
  if (category.sealedAt) throw new Error("Mühürlü kararı önce düzenlemeye aç.");
  return {
    ...category,
    nominees: [...new Set([...category.nominees, gameId])],
  };
}
export function removeNominee(
  category: CeremonyCategory,
  gameId: string,
): CeremonyCategory {
  if (category.sealedAt) throw new Error("Mühürlü kararı önce düzenlemeye aç.");
  return {
    ...category,
    nominees: category.nominees.filter((id) => id !== gameId),
    evaluations: category.evaluations.filter((e) => e.gameId !== gameId),
  };
}
export function weightedScore(
  category: CeremonyCategory,
  gameId: string,
): number | null {
  if (!category.criteria.length) return null;
  const values = category.criteria.map((c) => ({
    weight: c.weight,
    score: category.evaluations.find(
      (e) => e.gameId === gameId && e.criterionId === c.id,
    )?.score,
  }));
  if (values.some((v) => v.score === undefined)) return null;
  return (
    values.reduce((n, v) => n + v.score! * v.weight, 0) /
    values.reduce((n, v) => n + v.weight, 0)
  );
}
export function sealWinner(
  category: CeremonyCategory,
  gameId: string,
  reason: string,
): CeremonyCategory {
  if (category.sealedAt) throw new Error("Bu kategori zaten mühürlendi.");
  if (!category.nominees.includes(gameId))
    throw new Error("Kazanan adaylar arasından seçilmeli.");
  return {
    ...category,
    winner: gameId,
    reason,
    sealedAt: new Date().toISOString(),
  };
}
export function reopenCategory(category: CeremonyCategory): CeremonyCategory {
  if (!category.winner || !category.sealedAt) return category;
  return {
    ...category,
    winner: null,
    sealedAt: null,
    revisions: [
      ...category.revisions,
      {
        gameId: category.winner,
        reason: category.reason,
        sealedAt: category.sealedAt,
      },
    ],
  };
}
export function chooseBest(
  library: Library,
  gameId: string,
  reason: string,
): Library {
  const previous = library.bestHistory.find((b) => b.endedAt === null);
  if (previous?.gameId === gameId)
    throw new Error("Bu oyun zaten Best for Me seçimin.");
  const now = new Date().toISOString();
  return librarySchema.parse({
    ...library,
    bestHistory: [
      ...library.bestHistory.map((b) =>
        b.endedAt ? b : { ...b, endedAt: now },
      ),
      {
        id: crypto.randomUUID(),
        gameId,
        reason,
        selectedAt: now,
        endedAt: null,
      },
    ],
  });
}
