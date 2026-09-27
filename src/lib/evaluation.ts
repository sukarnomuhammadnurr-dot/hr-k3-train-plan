export const COMMENT_CATS = [
  "Penyampaian Materi",
  "Penguasaan Materi",
  "Interaksi dengan Peserta",
  "Contoh Praktik Lapangan",
  "Kedisiplinan Waktu",
  "Media Pembelajaran",
  "Kejelasan Materi",
  "Lainnya",
];
// Legacy categories kept for filtering old data
export const LEGACY_CATS = ["Sikap Trainer", "Waktu Training", "Media Presentasi", "Praktik Lapangan"];
export const POSITIVE_CATS = ["Penyampaian materi jelas", "Trainer interaktif", "Mudah dipahami", "Disiplin", "Penguasaan materi baik"];
export const NEGATIVE_CATS = ["Materi kurang jelas", "Penyampaian terlalu cepat", "Kurang interaksi", "Kurang contoh praktek", "Masukan lainnya"];

/** All categories of one evaluation (multi-select array, falling back to the old single category). */
export const evalCategories = (r: { categories?: string[] | null; category?: string | null }) =>
  r.categories && r.categories.length ? r.categories : r.category ? [r.category] : [];

export const ASPECTS = [
  { key: "penguasaan", label: "Penguasaan Materi" },
  { key: "penyampaian", label: "Cara Penyampaian Materi" },
  { key: "interaksi", label: "Interaksi dengan Peserta" },
  { key: "kedisiplinan", label: "Kedisiplinan Waktu" },
  { key: "praktik", label: "Contoh Praktik Lapangan" },
] as const;
export type AspectKey = (typeof ASPECTS)[number]["key"];
export type Aspects = Partial<Record<AspectKey, number>>;

export const EVAL_MATERIALS = [
  "Safety Riding",
  "K3 Umum",
  "Perilaku Safety",
  "Post Test Safety",
  "Pembagian Makan Siang",
  "Pengoperasian Alat Berat",
  "Bekerja di Ketinggian & Pengelasan",
  "Environmental",
];

/** 2026 up to at least 2050, and always 25 years ahead of today — grows automatically. */
export const yearOptions = (extra: number[] = []) => {
  const end = Math.max(2050, new Date().getFullYear() + 25);
  const s = new Set<number>(extra);
  for (let y = 2026; y <= end; y++) s.add(y);
  return [...s].sort((a, b) => a - b);
};

export const evalMaterials = (r: { materials?: string[] | null; material_name?: string | null }) =>
  r.materials && r.materials.length ? r.materials : r.material_name ? r.material_name.split(", ") : [];

export const aspectsOf = (r: { aspects?: unknown }): Aspects =>
  r.aspects && typeof r.aspects === "object" ? (r.aspects as Aspects) : {};

export const todayJakarta = () =>
  new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
