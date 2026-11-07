import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { calculateTopsis } from '../utils/topsis.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Password awal hanya boleh berasal dari environment atau dibuat acak.
// Tidak ada kredensial default yang ditulis di source code.
function resolveSeedPassword(envKey) {
  const fromEnv = process.env[envKey];
  if (fromEnv) {
    if (fromEnv.length < 8) {
      throw new Error(`${envKey} minimal 8 karakter.`);
    }
    return { value: fromEnv, generated: false };
  }
  return {
    value: `Pnb-${crypto.randomBytes(18).toString('base64url')}9`,
    generated: true,
  };
}

const plants = [
  {
    slug: 'monstera-deliciosa',
    name: 'Monstera Deliciosa',
    latin_name: 'Monstera deliciosa',
    category: 'Daun Lebar',
    price: 185000,
    size: 'large',
    light: 'bright',
    water: 'weekly',
    humidity: 'high',
    temp_min: 18,
    temp_max: 30,
    care: 'medium',
    pet_safe: 0,
    stock: 12,
    image: '/plants/monstera.jpg',
    description:
      'Monstera dengan daun berlubang ikonik ini menjadi primadona dekorasi indoor. Tumbuh cepat dan memberi kesan tropis pada ruangan yang terang.',
    tips: 'Letakkan dekat jendela dengan cahaya terang tidak langsung. Siram saat 2–3 cm lapisan atas media mulai kering dan bersihkan daun secara berkala.',
    warning: 'Daun dan batang berpotensi beracun jika tertelan hewan peliharaan atau anak kecil.',
  },
  {
    slug: 'snake-plant',
    name: 'Snake Plant',
    latin_name: 'Sansevieria trifasciata',
    category: 'Sukulen',
    price: 95000,
    size: 'medium',
    light: 'low',
    water: 'rare',
    humidity: 'low',
    temp_min: 16,
    temp_max: 30,
    care: 'easy',
    pet_safe: 1,
    stock: 25,
    image: '/plants/snake-plant.jpg',
    description:
      'Tanaman serba bisa yang tahan cahaya minim dan jarang disiram. Cocok untuk pemula, kamar tidur, maupun ruang kerja tanpa jendela besar.',
    tips: 'Siram hanya ketika media benar-benar kering, sekitar dua minggu sekali. Hindari genangan air pada pot.',
    warning: 'Tidak disarankan untuk area dengan kelembapan sangat tinggi karena rentan busuk akar.',
  },
  {
    slug: 'peace-lily',
    name: 'Peace Lily',
    latin_name: 'Spathiphyllum wallisii',
    category: 'Bunga',
    price: 120000,
    size: 'medium',
    light: 'medium',
    water: 'weekly',
    humidity: 'high',
    temp_min: 18,
    temp_max: 27,
    care: 'easy',
    pet_safe: 0,
    stock: 18,
    image: '/plants/peace-lily.jpg',
    description:
      'Daun hijau mengkilap dengan bunga putih elegan. Memberi kelembapan alami dan tampilan bersih pada ruangan dengan cahaya sedang.',
    tips: 'Jaga media tetap lembap namun tidak tergenang. Semprot daun pada ruangan ber-AC.',
    warning: 'Beracun bagi kucing dan anjing jika tertelan.',
  },
  {
    slug: 'golden-pothos',
    name: 'Golden Pothos',
    latin_name: 'Epipremnum aureum',
    category: 'Merambat',
    price: 65000,
    size: 'small',
    light: 'low',
    water: 'weekly',
    humidity: 'medium',
    temp_min: 18,
    temp_max: 29,
    care: 'easy',
    pet_safe: 0,
    stock: 30,
    image: '/plants/pothos.jpg',
    description:
      'Tanaman merambat dengan daun hijau kekuningan yang mudah tumbuh. Pilihan ekonomis untuk menggantung atau menutup rak.',
    tips: 'Potong ujung batang untuk merangsang pertumbuhan rimbun. Siram saat media mulai kering.',
    warning: 'Beracun bagi hewan peliharaan jika dimakan.',
  },
  {
    slug: 'zz-plant',
    name: 'ZZ Plant',
    latin_name: 'Zamioculcas zamiifolia',
    category: 'Daun Lebar',
    price: 145000,
    size: 'medium',
    light: 'low',
    water: 'rare',
    humidity: 'low',
    temp_min: 18,
    temp_max: 26,
    care: 'easy',
    pet_safe: 0,
    stock: 14,
    image: '/plants/zz-plant.jpg',
    description:
      'Tanaman dengan daun mengilap yang sangat toleran terhadap kurang cahaya dan jarang disiram. Ideal untuk kantor dan ruangan minim perawatan.',
    tips: 'Siram dua minggu sekali atau saat media kering total. Bersihkan daun dengan kain lembap.',
    warning: 'Beracun bagi hewan peliharaan dan manusia jika tertelan.',
  },
  {
    slug: 'calathea-orbifolia',
    name: 'Calathea Orbifolia',
    latin_name: 'Calathea orbifolia',
    category: 'Daun Lebar',
    price: 165000,
    size: 'medium',
    light: 'medium',
    water: 'frequent',
    humidity: 'high',
    temp_min: 18,
    temp_max: 25,
    care: 'hard',
    pet_safe: 1,
    stock: 9,
    image: '/plants/calathea.jpg',
    description:
      'Daun besar bergaris perak yang menutup pada malam hari. Tanaman aman untuk hewan peliharaan dengan kebutuhan kelembapan tinggi.',
    tips: 'Gunakan air bebas klorin, jaga kelembapan di atas 60%, dan jauhkan dari sinar matahari langsung.',
    warning: 'Sensitif terhadap air keras dan angin dari AC.',
  },
  {
    slug: 'aloe-vera',
    name: 'Aloe Vera',
    latin_name: 'Aloe barbadensis miller',
    category: 'Sukulen',
    price: 55000,
    size: 'small',
    light: 'full',
    water: 'rare',
    humidity: 'low',
    temp_min: 15,
    temp_max: 30,
    care: 'easy',
    pet_safe: 0,
    stock: 22,
    image: '/plants/aloe-vera.jpg',
    description:
      'Sukulen dengan gel daun yang bermanfaat. Membutuhkan sinar matahari cukup dan media kering, cocok untuk balkon atau dekat jendela.',
    tips: 'Gunakan media porous, siram setiap 2–3 minggu, dan pastikan pot memiliki lubang drainase.',
    warning: 'Lidah buaya beracun bagi kucing dan anjing jika dimakan.',
  },
  {
    slug: 'spider-plant',
    name: 'Spider Plant',
    latin_name: 'Chlorophytum comosum',
    category: 'Gantung',
    price: 75000,
    size: 'small',
    light: 'bright',
    water: 'weekly',
    humidity: 'medium',
    temp_min: 16,
    temp_max: 27,
    care: 'easy',
    pet_safe: 1,
    stock: 20,
    image: '/plants/spider-plant.jpg',
    description:
      'Tanaman gantung dengan daun bergaris putih yang menghasilkan anakan unik. Aman untuk hewan peliharaan dan mudah diperbanyak.',
    tips: 'Gantung dekat jendela terang tidak langsung. Pindahkan anakan setelah akar muncul.',
    warning: 'Ujung daun dapat mengering jika udara terlalu kering.',
  },
];

const criteria = [
  { code: 'C1', name: 'Kecocokan Intensitas Cahaya', weight: 20, attribute: 'benefit', description: 'Kesesuaian kebutuhan cahaya tanaman dengan intensitas cahaya ruangan.', sort_order: 1 },
  { code: 'C2', name: 'Kecocokan Suhu Ruangan', weight: 10, attribute: 'benefit', description: 'Kesesuaian rentang suhu ideal tanaman dengan suhu ruangan.', sort_order: 2 },
  { code: 'C3', name: 'Kecocokan Kelembapan', weight: 10, attribute: 'benefit', description: 'Kesesuaian kebutuhan kelembapan tanaman dengan kondisi ruangan.', sort_order: 3 },
  { code: 'C4', name: 'Kesesuaian Ukuran Tanaman', weight: 15, attribute: 'benefit', description: 'Kesesuaian ukuran tanaman dengan luas area penempatan.', sort_order: 4 },
  { code: 'C5', name: 'Kecocokan Frekuensi Penyiraman', weight: 15, attribute: 'benefit', description: 'Kesesuaian kebutuhan penyiraman dengan rutinitas pelanggan.', sort_order: 5 },
  { code: 'C6', name: 'Kemudahan Perawatan', weight: 10, attribute: 'benefit', description: 'Tingkat kemudahan perawatan dibanding pengalaman pelanggan.', sort_order: 6 },
  { code: 'C7', name: 'Kesesuaian Harga dengan Anggaran', weight: 15, attribute: 'benefit', description: 'Kesesuaian harga tanaman dengan anggaran pelanggan.', sort_order: 7 },
  { code: 'C8', name: 'Keamanan untuk Hewan Peliharaan', weight: 5, attribute: 'benefit', description: 'Tingkat keamanan tanaman bagi hewan peliharaan di rumah.', sort_order: 8 },
];

const scoreMatrix = {
  'monstera-deliciosa': { C1: 4, C2: 4, C3: 4, C4: 2, C5: 4, C6: 3, C7: 3, C8: 1 },
  'snake-plant': { C1: 5, C2: 4, C3: 3, C4: 4, C5: 5, C6: 5, C7: 4, C8: 5 },
  'peace-lily': { C1: 3, C2: 4, C3: 5, C4: 3, C5: 4, C6: 4, C7: 4, C8: 1 },
  'golden-pothos': { C1: 5, C2: 5, C3: 3, C4: 5, C5: 4, C6: 5, C7: 5, C8: 1 },
  'zz-plant': { C1: 5, C2: 4, C3: 3, C4: 3, C5: 5, C6: 5, C7: 4, C8: 1 },
  'calathea-orbifolia': { C1: 3, C2: 3, C3: 5, C4: 4, C5: 2, C6: 2, C7: 3, C8: 4 },
  'aloe-vera': { C1: 5, C2: 4, C3: 2, C4: 4, C5: 5, C6: 4, C7: 5, C8: 2 },
  'spider-plant': { C1: 4, C2: 4, C3: 3, C4: 4, C5: 4, C6: 5, C7: 5, C8: 5 },
};

const consultations = [
  {
    email: 'budi@example.com',
    light: 'bright', temperature: 27, humidity: 'high', area: 'large', water: 'weekly',
    experience: 'beginner', budget: 250000, pet_owner: 1,
    notes: 'Ruang tamu dekat jendela besar, ada kucing di rumah. Ingin tanaman yang rimbun dan aman untuk kucing.',
    daysAgo: 2,
  },
  {
    email: 'siti@example.com',
    light: 'low', temperature: 24, humidity: 'medium', area: 'small', water: 'rare',
    experience: 'beginner', budget: 150000, pet_owner: 0,
    notes: 'Kamar tidur tanpa jendela besar, sering ditinggal kerja. Cari tanaman yang tidak perlu sering disiram.',
    daysAgo: 9,
  },
  {
    email: 'budi@example.com',
    light: 'medium', temperature: 26, humidity: 'medium', area: 'medium', water: 'weekly',
    experience: 'intermediate', budget: 200000, pet_owner: 0,
    notes: 'Ruang kerja dengan AC, ingin tanaman meja yang mudah dirawat.',
    daysAgo: 34,
  },
  {
    email: 'siti@example.com',
    light: 'bright', temperature: 29, humidity: 'low', area: 'small', water: 'rare',
    experience: 'beginner', budget: 100000, pet_owner: 0,
    notes: 'Balkon kecil yang terkena matahari pagi.',
    daysAgo: 66,
  },
  {
    email: 'budi@example.com',
    light: 'low', temperature: 25, humidity: 'high', area: 'medium', water: 'frequent',
    experience: 'expert', budget: 300000, pet_owner: 1,
    notes: 'Kamar mandi dengan kelembapan tinggi dan cahaya minim, punya anjing kecil.',
    daysAgo: 95,
  },
  {
    email: 'siti@example.com',
    light: 'medium', temperature: 23, humidity: 'high', area: 'large', water: 'frequent',
    experience: 'intermediate', budget: 400000, pet_owner: 1,
    notes: 'Ruang keluarga luas, ingin tanaman besar yang aman untuk kucing.',
    daysAgo: 140,
  },
  {
    email: 'budi@example.com',
    light: 'full', temperature: 30, humidity: 'low', area: 'small', water: 'rare',
    experience: 'beginner', budget: 120000, pet_owner: 0,
    notes: 'Area teras yang panas, ingin tanaman tahan matahari.',
    daysAgo: 175,
  },
];

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'panambas',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'panambas_spk',
    multipleStatements: true,
    dateStrings: true,
    decimalNumbers: true,
  });

  console.log('• Membuat ulang skema database...');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await connection.query(schema);

  console.log('• Menyiapkan akun pengguna...');
  const adminPassword = resolveSeedPassword('SEED_ADMIN_PASSWORD');
  const customerPassword = resolveSeedPassword('SEED_CUSTOMER_PASSWORD');
  const adminHash = await bcrypt.hash(adminPassword.value, 10);
  const customerHash = await bcrypt.hash(customerPassword.value, 10);
  await connection.query(
    `INSERT INTO users (name, email, password, role, phone, address) VALUES
     (?, ?, ?, 'admin', '0812-3456-7890', 'Toko Tanaman Panambas, Kota Bandung'),
     (?, ?, ?, 'customer', '0813-9876-5432', 'Jl. Melati No. 12, Bandung'),
     (?, ?, ?, 'customer', '0857-1122-3344', 'Jl. Kenanga No. 8, Bandung')`,
    [
      'Admin Panambas', 'admin@panambas.id', adminHash,
      'Budi Santoso', 'budi@example.com', customerHash,
      'Siti Rahmawati', 'siti@example.com', customerHash,
    ]
  );

  console.log('• Menyiapkan data tanaman...');
  const plantIds = {};
  for (const plant of plants) {
    const [result] = await connection.query(
      `INSERT INTO plants
       (slug, name, latin_name, category, price, size, light, water, humidity, temp_min, temp_max, care, pet_safe, stock, description, tips, warning, image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        plant.slug, plant.name, plant.latin_name, plant.category, plant.price, plant.size,
        plant.light, plant.water, plant.humidity, plant.temp_min, plant.temp_max, plant.care,
        plant.pet_safe, plant.stock, plant.description, plant.tips, plant.warning, plant.image,
      ]
    );
    plantIds[plant.slug] = result.insertId;
  }

  console.log('• Menyiapkan kriteria dan bobot...');
  const criteriaIds = {};
  for (const criterion of criteria) {
    const [result] = await connection.query(
      'INSERT INTO criteria (code, name, description, weight, attribute, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [criterion.code, criterion.name, criterion.description, criterion.weight, criterion.attribute, criterion.sort_order]
    );
    criteriaIds[criterion.code] = result.insertId;
  }

  console.log('• Mengisi matriks keputusan...');
  for (const [slug, scores] of Object.entries(scoreMatrix)) {
    for (const [code, score] of Object.entries(scores)) {
      await connection.query(
        'INSERT INTO plant_scores (plant_id, criteria_id, score) VALUES (?, ?, ?)',
        [plantIds[slug], criteriaIds[code], score]
      );
    }
  }

  console.log('• Menambahkan favorit contoh...');
  await connection.query(
    `INSERT INTO favorites (user_id, plant_id) VALUES
     (2, ?), (2, ?), (3, ?), (3, ?)`,
    [plantIds['monstera-deliciosa'], plantIds['snake-plant'], plantIds['peace-lily'], plantIds['calathea-orbifolia']]
  );

  console.log('• Menjalankan simulasi konsultasi dan TOPSIS...');
  const [plantRows] = await connection.query('SELECT * FROM plants ORDER BY id');
  const [criteriaRows] = await connection.query('SELECT * FROM criteria ORDER BY sort_order');
  const [scoreRows] = await connection.query(
    `SELECT ps.plant_id, c.code, ps.score FROM plant_scores ps JOIN criteria c ON c.id = ps.criteria_id`
  );
  const scoresMap = {};
  for (const row of scoreRows) {
    scoresMap[row.plant_id] ??= {};
    scoresMap[row.plant_id][row.code] = Number(row.score);
  }

  const [userRows] = await connection.query('SELECT id, name, email FROM users');
  const userIds = Object.fromEntries(userRows.map((user) => [user.email, user.id]));

  for (const consultation of consultations) {
    const date = new Date();
    date.setDate(date.getDate() - consultation.daysAgo);
    const created = date.toISOString().slice(0, 19).replace('T', ' ');
    const result = calculateTopsis(plantRows, criteriaRows, scoresMap, consultation);

    const [insert] = await connection.query(
      `INSERT INTO consultations
       (user_id, light, temperature, humidity, area, water, experience, budget, pet_owner, notes, eligible_count, excluded_count, calculation, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userIds[consultation.email], consultation.light, consultation.temperature, consultation.humidity,
        consultation.area, consultation.water, consultation.experience, consultation.budget,
        consultation.pet_owner, consultation.notes, result.rows.length, result.excluded.length,
        JSON.stringify({
          criteria: result.criteria,
          idealPositive: result.idealPositive,
          idealNegative: result.idealNegative,
          totalWeight: result.totalWeight,
          excluded: result.excluded,
          rows: result.rows.map((row) => ({
            plantId: row.plantId,
            plantName: row.plant.name,
            price: row.plant.price,
            base: row.base,
            compat: row.compat,
            values: row.values,
            normalized: row.normalized,
            weighted: row.weighted,
            dPlus: row.dPlus,
            dMinus: row.dMinus,
            preference: row.preference,
            rank: row.rank,
            reasons: row.reasons.map((reason) => reason.text),
          })),
          calculatedAt: result.calculatedAt,
        }),
        created,
      ]
    );

    for (const row of result.rows) {
      await connection.query(
        'INSERT INTO recommendations (consultation_id, plant_id, score, rank_no, reason) VALUES (?, ?, ?, ?, ?)',
        [insert.insertId, row.plantId, row.preference, row.rank, row.reasons.map((reason) => reason.text).join(' ')]
      );
    }
  }

  console.log('• Menulis activity log...');
  await connection.query(
    `INSERT INTO activity_logs (user_id, type, message, created_at) VALUES
     (2, 'consultation', 'Budi Santoso mengirim konsultasi baru', DATE_SUB(NOW(), INTERVAL 2 DAY)),
     (3, 'consultation', 'Siti Rahmawati menyimpan hasil rekomendasi', DATE_SUB(NOW(), INTERVAL 9 DAY)),
     (1, 'plant', 'Admin memperbarui data Calathea Orbifolia', DATE_SUB(NOW(), INTERVAL 12 DAY)),
     (1, 'criteria', 'Admin memperbarui bobot kriteria C1 menjadi 20%', DATE_SUB(NOW(), INTERVAL 15 DAY)),
     (2, 'favorite', 'Budi Santoso menambahkan Monstera Deliciosa ke favorit', DATE_SUB(NOW(), INTERVAL 3 DAY))`
  );

  await connection.end();
  console.log('\n✔ Seed selesai. Database panambas_spk siap digunakan.');
  console.log('  Admin    : admin@panambas.id');
  console.log('  Pelanggan: budi@example.com, siti@example.com');
  if (adminPassword.generated) {
    console.log(`  Password admin awal (hanya ditampilkan sekali): ${adminPassword.value}`);
  } else {
    console.log('  Password admin awal diambil dari SEED_ADMIN_PASSWORD.');
  }
  if (customerPassword.generated) {
    console.log(`  Password pelanggan awal (hanya ditampilkan sekali): ${customerPassword.value}`);
  } else {
    console.log('  Password pelanggan awal diambil dari SEED_CUSTOMER_PASSWORD.');
  }
  console.log('  Segera ganti password melalui halaman Profil setelah login.\n');
}

main().catch((error) => {
  console.error('✖ Seed gagal:', error.message);
  process.exit(1);
});
