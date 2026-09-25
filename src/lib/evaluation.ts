export const POSITIVE_CATS = [
  "Penyampaian materi jelas",
  "Trainer interaktif",
  "Mudah dipahami",
  "Disiplin",
  "Penguasaan materi baik",
];
export const NEGATIVE_CATS = [
  "Materi kurang jelas",
  "Penyampaian terlalu cepat",
  "Kurang interaksi",
  "Kurang contoh praktek",
  "Masukan lainnya",
];
export const todayJakarta = () =>
  new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
