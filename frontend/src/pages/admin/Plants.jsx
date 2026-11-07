import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  Leaf,
  Loader2,
  PawPrint,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Sprout,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import PlantImage from '../../components/PlantImage';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  Toggle,
  cx,
} from '../../components/ui';
import {
  CARE_LABELS,
  CARE_OPTIONS,
  CATEGORIES,
  HUMIDITY_LABELS,
  HUMIDITY_OPTIONS,
  LIGHT_LABELS,
  LIGHT_OPTIONS,
  SIZE_LABELS,
  SIZE_OPTIONS,
  WATER_LABELS,
  WATER_OPTIONS,
} from '../../lib/constants';
import { rupiah } from '../../lib/format';

const PAGE_SIZE = 8;

const EMPTY_FORM = {
  name: '',
  latinName: '',
  category: 'Daun Lebar',
  price: '',
  size: 'medium',
  light: 'bright',
  water: 'weekly',
  humidity: 'medium',
  tempMin: 18,
  tempMax: 30,
  care: 'easy',
  petSafe: false,
  stock: 10,
  description: '',
  tips: '',
  warning: '',
  image: '',
};

export default function AdminPlants() {
  const toast = useToast();
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [serverError, setServerError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/plants?sort=name')
      .then((data) => setPlants(data.plants))
      .catch((error) => toast.error(error.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Data Tanaman · Panambas';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, category]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return plants.filter((plant) => {
      const matchTerm = !term || `${plant.name} ${plant.latinName} ${plant.category}`.toLowerCase().includes(term);
      const matchCategory = !category || plant.category === category;
      return matchTerm && matchCategory;
    });
  }, [plants, search, category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setServerError('');
    setModalOpen(true);
  };

  const openEdit = (plant) => {
    setEditing(plant);
    setForm({
      name: plant.name,
      latinName: plant.latinName || '',
      category: plant.category,
      price: plant.price,
      size: plant.size,
      light: plant.light,
      water: plant.water,
      humidity: plant.humidity,
      tempMin: plant.tempMin,
      tempMax: plant.tempMax,
      care: plant.care,
      petSafe: Boolean(plant.petSafe),
      stock: plant.stock,
      description: plant.description || '',
      tips: plant.tips || '',
      warning: plant.warning || '',
      image: plant.image || '',
    });
    setErrors({});
    setServerError('');
    setModalOpen(true);
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Nama minimal 2 karakter.';
    if (!CATEGORIES.includes(form.category)) next.category = 'Pilih kategori.';
    if (!Number(form.price) || Number(form.price) <= 0) next.price = 'Harga harus lebih dari 0.';
    if (Number(form.stock) < 0) next.stock = 'Stok tidak boleh negatif.';
    if (Number(form.tempMin) >= Number(form.tempMax)) next.tempMax = 'Suhu maksimal harus lebih besar dari minimal.';
    if (form.description.trim().length < 10) next.description = 'Deskripsi minimal 10 karakter.';
    if (form.tips.trim().length < 10) next.tips = 'Tips perawatan minimal 10 karakter.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 2 MB.');
      return;
    }
    setUploading(true);
    try {
      const data = await api.upload(file);
      update('image', data.url);
      toast.success('Foto tanaman berhasil diunggah.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUploading(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setServerError('');
    const payload = {
      ...form,
      name: form.name.trim(),
      latinName: form.latinName.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      tempMin: Number(form.tempMin),
      tempMax: Number(form.tempMax),
      petSafe: form.petSafe ? 1 : 0,
    };
    try {
      if (editing) {
        await api.put(`/plants/${editing.id}`, payload);
        toast.success('Data tanaman berhasil diperbarui.');
      } else {
        await api.post('/plants', payload);
        toast.success('Tanaman baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      load();
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/plants/${deleteTarget.id}`);
      toast.success(`${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Loading label="Memuat data tanaman..." />;

  const petSafeCount = plants.filter((plant) => plant.petSafe).length;
  const lowStock = plants.filter((plant) => plant.stock <= 5).length;

  return (
    <div>
      <PageHeader
        eyebrow="Master data"
        title="Manajemen Data Tanaman"
        description="Kelola alternatif tanaman yang menjadi kandidat dalam perhitungan TOPSIS, termasuk atribut dan foto."
        actions={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Tambah Tanaman
          </button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Leaf} label="Total tanaman" value={plants.length} hint="alternatif terdaftar" />
        <StatCard icon={PawPrint} label="Aman hewan" value={petSafeCount} hint={`${plants.length - petSafeCount} perlu perhatian`} tone="sky" />
        <StatCard icon={AlertTriangle} label="Stok menipis" value={lowStock} hint="≤ 5 unit" tone="amber" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, latin, kategori..." className="input pl-10 text-xs" />
          </div>
          <div className="flex items-center gap-2">
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="input w-full py-2 text-xs sm:w-44">
              <option value="">Semua kategori</option>
              {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <span className="hidden text-xs text-slate-400 sm:block">{filtered.length} data</span>
          </div>
        </div>

        {paged.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="table-modern min-w-[980px]">
                <thead>
                  <tr>
                    <th>Tanaman</th>
                    <th>Kategori</th>
                    <th>Harga</th>
                    <th>Cahaya / Air</th>
                    <th>Perawatan</th>
                    <th>Hewan</th>
                    <th>Stok</th>
                    <th className="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((plant) => (
                    <tr key={plant.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <PlantImage src={plant.image} alt={plant.name} className="h-11 w-11 shrink-0 rounded-xl" iconClass="h-4 w-4" />
                          <div className="min-w-0">
                            <p className="font-semibold text-ink-900">{plant.name}</p>
                            <p className="text-[10px] italic text-slate-400">{plant.latinName}</p>
                          </div>
                        </div>
                      </td>
                      <td><Badge tone="slate">{plant.category}</Badge></td>
                      <td className="whitespace-nowrap font-semibold text-leaf-700">{rupiah(plant.price)}</td>
                      <td>
                        <p className="text-[11px] text-slate-600">{LIGHT_LABELS[plant.light]}</p>
                        <p className="text-[10px] text-slate-400">{WATER_LABELS[plant.water]}</p>
                      </td>
                      <td>
                        <Badge tone={plant.care === 'easy' ? 'leaf' : plant.care === 'medium' ? 'amber' : 'rose'}>{CARE_LABELS[plant.care]}</Badge>
                      </td>
                      <td>
                        {plant.petSafe ? <Badge tone="leaf">Aman</Badge> : <Badge tone="rose">Toksik</Badge>}
                      </td>
                      <td>
                        <span className={cx('text-xs font-semibold', plant.stock <= 5 ? 'text-amber-600' : 'text-slate-600')}>{plant.stock} unit</span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => openEdit(plant)} className="rounded-lg p-2 text-slate-400 hover:bg-leaf-50 hover:text-leaf-700" title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(plant)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Hapus">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onChange={setPage} totalItems={filtered.length} pageSize={PAGE_SIZE} />
          </>
        ) : (
          <div className="p-5">
            <EmptyState
              icon={Sprout}
              title="Tanaman tidak ditemukan"
              description="Ubah kata kunci pencarian atau tambahkan tanaman baru ke katalog."
              action={<button type="button" onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah tanaman</button>}
            />
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Tambah Tanaman Baru'}
        subtitle={editing ? 'Perubahan atribut akan memengaruhi perhitungan konsultasi berikutnya.' : 'Tanaman baru otomatis mendapat skor awal 3 pada setiap kriteria.'}
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <p className="hidden text-[11px] text-slate-400 sm:block">Kolom bertanda * wajib diisi.</p>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>Batal</button>
              <button type="submit" form="plant-form" className="btn-primary" disabled={saving || uploading}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {saving ? 'Menyimpan...' : 'Simpan tanaman'}
              </button>
            </div>
          </div>
        }
      >
        <form id="plant-form" onSubmit={save} className="space-y-5" noValidate>
          {serverError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">{serverError}</div>
          ) : null}

          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="w-full sm:w-44">
              <p className="label">Foto tanaman</p>
              <div className="relative overflow-hidden rounded-2xl border border-slate-200">
                <PlantImage src={form.image} alt="Preview tanaman" className="aspect-square" iconClass="h-8 w-8" />
                <label className="absolute inset-x-2 bottom-2 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/90 py-1.5 text-[10px] font-bold text-slate-700 backdrop-blur hover:bg-white">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  {uploading ? 'Mengunggah...' : 'Ganti foto'}
                  <input type="file" accept="image/*" onChange={handleUpload} className="hidden" disabled={uploading} />
                </label>
              </div>
              {form.image ? (
                <button type="button" onClick={() => update('image', '')} className="mt-1.5 text-[10px] font-semibold text-rose-600 hover:underline">Hapus foto</button>
              ) : null}
            </div>

            <div className="flex-1 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama tanaman" required error={errors.name}>
                  <input value={form.name} onChange={(event) => update('name', event.target.value)} className={cx('input', errors.name && 'input-error')} placeholder="Monstera Deliciosa" />
                </Field>
                <Field label="Nama latin">
                  <input value={form.latinName} onChange={(event) => update('latinName', event.target.value)} className="input" placeholder="Monstera deliciosa" />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Kategori" required error={errors.category}>
                  <select value={form.category} onChange={(event) => update('category', event.target.value)} className="input">
                    {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label="Harga (Rp)" required error={errors.price}>
                  <input type="number" min={1000} step={1000} value={form.price} onChange={(event) => update('price', event.target.value)} className={cx('input', errors.price && 'input-error')} placeholder="150000" />
                </Field>
                <Field label="Stok" required error={errors.stock}>
                  <input type="number" min={0} value={form.stock} onChange={(event) => update('stock', event.target.value)} className={cx('input', errors.stock && 'input-error')} />
                </Field>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Kebutuhan cahaya" required>
              <select value={form.light} onChange={(event) => update('light', event.target.value)} className="input">
                {LIGHT_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Frekuensi penyiraman" required>
              <select value={form.water} onChange={(event) => update('water', event.target.value)} className="input">
                {WATER_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Kelembapan" required>
              <select value={form.humidity} onChange={(event) => update('humidity', event.target.value)} className="input">
                {HUMIDITY_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label} ({item.hint})</option>)}
              </select>
            </Field>
            <Field label="Ukuran tanaman" required>
              <select value={form.size} onChange={(event) => update('size', event.target.value)} className="input">
                {SIZE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label} ({item.hint})</option>)}
              </select>
            </Field>
            <Field label="Tingkat perawatan" required>
              <select value={form.care} onChange={(event) => update('care', event.target.value)} className="input">
                {CARE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Suhu min (°C)" required error={errors.tempMax}>
                <input type="number" value={form.tempMin} onChange={(event) => update('tempMin', event.target.value)} className="input" />
              </Field>
              <Field label="Suhu max (°C)" required>
                <input type="number" value={form.tempMax} onChange={(event) => update('tempMax', event.target.value)} className="input" />
              </Field>
            </div>
          </div>

          <div className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start gap-3">
              <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', form.petSafe ? 'bg-leaf-50 text-leaf-700' : 'bg-rose-50 text-rose-600')}>
                {form.petSafe ? <PawPrint className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              </span>
              <div>
                <p className="text-xs font-semibold text-ink-900">Aman untuk hewan peliharaan</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">Jika aktif, tanaman tetap menjadi kandidat saat pelanggan memiliki hewan peliharaan.</p>
              </div>
            </div>
            <Toggle checked={form.petSafe} onChange={(value) => update('petSafe', value)} />
          </div>

          <div className="grid gap-4">
            <Field label="Deskripsi tanaman" required error={errors.description}>
              <textarea rows={3} value={form.description} onChange={(event) => update('description', event.target.value)} className={cx('input resize-none', errors.description && 'input-error')} placeholder="Deskripsi singkat karakter tanaman..." />
            </Field>
            <Field label="Tips perawatan" required error={errors.tips}>
              <textarea rows={2} value={form.tips} onChange={(event) => update('tips', event.target.value)} className={cx('input resize-none', errors.tips && 'input-error')} placeholder="Praktik perawatan yang disarankan..." />
            </Field>
            <Field label="Peringatan umum">
              <textarea rows={2} value={form.warning} onChange={(event) => update('warning', event.target.value)} className="input resize-none" placeholder="Contoh: beracun bagi hewan jika tertelan." />
            </Field>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
        title="Hapus tanaman?"
        description={`Data ${deleteTarget?.name} beserta skor matriks dan riwayat rekomendasinya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
      />
    </div>
  );
}
