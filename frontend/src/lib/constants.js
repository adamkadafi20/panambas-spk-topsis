export const LIGHT_OPTIONS = [
  { value: 'low', label: 'Cahaya Rendah', hint: 'Tanpa jendela / cahaya minim' },
  { value: 'medium', label: 'Cahaya Sedang', hint: 'Jendela kecil, tidak langsung' },
  { value: 'bright', label: 'Terang Tidak Langsung', hint: 'Dekat jendela, tanpa matahari langsung' },
  { value: 'full', label: 'Matahari Langsung', hint: 'Teras / balkon terkena matahari' },
];

export const LIGHT_LABELS = Object.fromEntries(LIGHT_OPTIONS.map((item) => [item.value, item.label]));

export const HUMIDITY_OPTIONS = [
  { value: 'low', label: 'Rendah', hint: '< 40%' },
  { value: 'medium', label: 'Sedang', hint: '40–60%' },
  { value: 'high', label: 'Tinggi', hint: '> 60%' },
];

export const HUMIDITY_LABELS = Object.fromEntries(HUMIDITY_OPTIONS.map((item) => [item.value, item.label]));

export const AREA_OPTIONS = [
  { value: 'small', label: 'Kecil', hint: '< 10 m²' },
  { value: 'medium', label: 'Sedang', hint: '10–20 m²' },
  { value: 'large', label: 'Luas', hint: '> 20 m²' },
];

export const AREA_LABELS = Object.fromEntries(AREA_OPTIONS.map((item) => [item.value, item.label]));

export const WATER_OPTIONS = [
  { value: 'rare', label: 'Jarang', hint: '± 2 minggu sekali' },
  { value: 'weekly', label: 'Mingguan', hint: '1x seminggu' },
  { value: 'frequent', label: 'Sering', hint: '2–3x seminggu' },
  { value: 'daily', label: 'Harian', hint: 'Setiap hari' },
];

export const WATER_LABELS = Object.fromEntries(WATER_OPTIONS.map((item) => [item.value, item.label]));

export const EXPERIENCE_OPTIONS = [
  { value: 'beginner', label: 'Pemula', hint: 'Baru mulai merawat tanaman' },
  { value: 'intermediate', label: 'Menengah', hint: 'Sudah punya beberapa tanaman' },
  { value: 'expert', label: 'Berpengalaman', hint: 'Terbiasa tanaman sensitif' },
];

export const EXPERIENCE_LABELS = Object.fromEntries(EXPERIENCE_OPTIONS.map((item) => [item.value, item.label]));

export const CARE_OPTIONS = [
  { value: 'easy', label: 'Mudah' },
  { value: 'medium', label: 'Sedang' },
  { value: 'hard', label: 'Sulit' },
];

export const CARE_LABELS = Object.fromEntries(CARE_OPTIONS.map((item) => [item.value, item.label]));

export const SIZE_OPTIONS = [
  { value: 'small', label: 'Kecil', hint: '≤ 30 cm' },
  { value: 'medium', label: 'Sedang', hint: '30–80 cm' },
  { value: 'large', label: 'Besar', hint: '> 80 cm' },
];

export const SIZE_LABELS = Object.fromEntries(SIZE_OPTIONS.map((item) => [item.value, item.label]));

export const CATEGORIES = ['Daun Lebar', 'Sukulen', 'Bunga', 'Merambat', 'Gantung'];

export const CRITERIA_SHORT = {
  C1: 'Cahaya',
  C2: 'Suhu',
  C3: 'Kelembapan',
  C4: 'Ukuran',
  C5: 'Penyiraman',
  C6: 'Perawatan',
  C7: 'Harga',
  C8: 'Hewan',
};
