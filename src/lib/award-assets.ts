// Logical identifiers stay stable when final Meshy GLBs arrive.
export const awardAssets = {
  goty: {
    label: "Yılın Oyunu",
    poster: "/awards/crystal-stage.webp",
    model: null as string | null,
    material: "gold",
  },
  category: {
    label: "Kategori Ödülü",
    poster: "/awards/crystal-stage.webp",
    model: null as string | null,
    material: "silver",
  },
  "best-for-me": {
    label: "Best for Me",
    poster: "/awards/ruby-stage.webp",
    model: null as string | null,
    material: "burgundy",
  },
} as const;
export type AwardType = keyof typeof awardAssets;
