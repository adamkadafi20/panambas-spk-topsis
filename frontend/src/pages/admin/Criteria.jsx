import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  ProgressBar,
  cx,
} from '../../components/ui';
import TopsisFormulaPanel from '../../components/topsis/TopsisFormulaPanel';

const EMPTY_FORM = { name: '', description: '', weight: 0, attribute: 'benefit' };

export default function Criteria() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [weights, setWeights] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [savingForm, setSavingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/criteria')
      .then((result) => {
        setData(result);
        setWeights(Object.fromEntries(result.criteria.map((item) => [item.id, Number(item.weight)])));
      })
      .catch((error) => toast.error(error.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Kriteria & Bobot · Panambas';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = useMemo(
    () => Number(Object.values(weights).reduce((sum, value) => sum + (Number(value) || 0), 0).toFixed(2)),
    [weights]
  );
  const valid = Math.abs(total - 100) < 0.01;
  const dirty = useMemo(() => {
    if (!data) return false;
    return data.criteria.some((item) => Number(item.weight) !== Number(weights[item.id]));
  }, [data, weights]);

  const updateWeight = (id, value) => {
    const numeric = value === '' ? 0 : Math.max(0, Math.min(100, Number(value)));
    setWeights((current) => ({ ...current, [id]: numeric }));
  };

  const saveWeights = async () => {
    if (!valid) {
      toast.error(`Total bobot harus 100%. Saat ini ${total}%.`);
      return;
    }
    setSaving(true);
    try {
      const result = await api.put('/criteria/weights', {
        weights: data.criteria.map((item) => ({ id: item.id, weight: Number(weights[item.id]) })),
      });
      setData(result);
      setWeights(Object.fromEntries(result.criteria.map((item) => [item.id, Number(item.weight)])));
      toast.success('Bobot kriteria berhasil disimpan.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, weight: Math.max(0, Number((100 - total).toFixed(2))) });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (criterion) => {
    setEditing(criterion);
    setForm({
      name: criterion.name,
      description: criterion.description || '',
      weight: Number(criterion.weight),
      attribute: criterion.attribute,
    });
    setFormError('');
    setModalOpen(true);
  };

  const saveCriterion = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 3) {
      setFormError('Nama kriteria minimal 3 karakter.');
      return;
    }
    setSavingForm(true);
    setFormError('');
    try {
      if (editing) {
        await api.put(`/criteria/${editing.id}`, {
          name: form.name.trim(),
          description: form.description.trim(),
          weight: Number(form.weight),
          attribute: form.attribute,
        });
        toast.success('Kriteria berhasil diperbarui.');
      } else {
        await api.post('/criteria', {
          name: form.name.trim(),
          description: form.description.trim(),
          weight: Number(form.weight),
          attribute: form.attribute,
        });
        toast.success('Kriteria berhasil ditambahkan.');
      }
      setModalOpen(false);
      load();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSavingForm(false);
    }
  };

  const removeCriterion = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/criteria/${deleteTarget.id}`);
      toast.success(`Kriteria ${deleteTarget.name} berhasil dihapus.`);
      setDeleteTarget(null);
      load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Loading label="Memuat kriteria dan bobot..." />;
  if (!data) return <p className="text-sm text-slate-500">Data kriteria tidak dapat dimuat.</p>;

  const remaining = Number((100 - total).toFixed(2));

  return (
    <div>
      <PageHeader
        eyebrow="Model TOPSIS"
        title="Kriteria & Bobot"
        description="Delapan kriteria penilaian dengan total bobot wajib 100%. Bobot menentukan seberapa besar pengaruh setiap kriteria dalam ranking."
        actions={
          <>
            <button type="button" onClick={load} className="btn-secondary"><RotateCcw className="h-4 w-4" /> Muat ulang</button>
            <button type="button" onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Kriteria</button>
          </>
        }
      />

      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_0.5fr]">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Total bobot kriteria</p>
              <div className="mt-1 flex items-end gap-2">
                <p className={cx('font-display text-4xl font-bold', valid ? 'text-leaf-700' : 'text-amber-600')}>{total}%</p>
                <span className="pb-1 text-xs text-slate-400">dari 100%</span>
              </div>
            </div>
            <Badge tone={valid ? 'leaf' : 'amber'} icon={valid ? CheckCircle2 : AlertTriangle}>
              {valid ? 'Valid' : `Selisih ${remaining > 0 ? '+' : ''}${remaining}%`}
            </Badge>
          </div>
          <ProgressBar value={total} className="mt-4 h-2.5" />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] leading-relaxed text-slate-500">
              {valid
                ? 'Bobot valid. Perhitungan TOPSIS dapat dijalankan untuk konsultasi pelanggan.'
                : 'Konsultasi akan ditolak hingga total bobot tepat 100%. Sesuaikan slider atau input bobot di bawah.'}
            </p>
            <div className="flex gap-2">
              {dirty ? <button type="button" onClick={load} className="btn-ghost btn-sm">Batalkan perubahan</button> : null}
              <button type="button" onClick={saveWeights} disabled={!dirty || saving} className="btn-primary btn-sm">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {saving ? 'Menyimpan...' : 'Simpan Bobot'}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-ink-950 p-5 text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-500/15 text-leaf-300"><Sparkles className="h-4 w-4" /></span>
          <p className="mt-3 font-display text-sm font-semibold">Interpretasi bobot</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
            Kriteria dengan bobot lebih tinggi memberi pengaruh lebih besar pada nilai preferensi akhir.
            C1 (cahaya) 20% dan C4/C5/C7 (15%) menjadi faktor dominan.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone="dark" className="border border-leaf-400/20 bg-leaf-400/10 text-leaf-300">Benefit ↑</Badge>
            <Badge tone="dark" className="border border-white/10 bg-white/5 text-white/60">Cost ↓</Badge>
          </div>
        </div>
      </div>

      <TopsisFormulaPanel totalWeight={total} />

      {!valid ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-xs leading-relaxed text-amber-800">
            <span className="font-bold">Perhatian.</span> Total bobot saat ini {total}% dan belum dapat digunakan untuk konsultasi.
            Pastikan penjumlahan seluruh kriteria tepat 100% sebelum menyimpan.
          </p>
        </div>
      ) : null}

      {data.criteria.length ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-modern min-w-[900px]">
              <thead>
                <tr>
                  <th className="w-16">Kode</th>
                  <th>Kriteria</th>
                  <th>Atribut</th>
                  <th className="w-64">Bobot</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.criteria.map((criterion) => {
                  const value = Number(weights[criterion.id] ?? 0);
                  return (
                    <tr key={criterion.id}>
                      <td>
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink-900 text-[11px] font-bold text-leaf-300">{criterion.code}</span>
                      </td>
                      <td>
                        <p className="text-sm font-semibold text-ink-900">{criterion.name}</p>
                        <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-slate-400">{criterion.description}</p>
                      </td>
                      <td>
                        <Badge tone={criterion.attribute === 'benefit' ? 'leaf' : 'sky'} icon={criterion.attribute === 'benefit' ? ArrowUpRight : ArrowDownRight}>
                          {criterion.attribute === 'benefit' ? 'Benefit' : 'Cost'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={50}
                            step={1}
                            value={value}
                            onChange={(event) => updateWeight(criterion.id, event.target.value)}
                            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-leaf-600"
                          />
                          <div className="relative w-20">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={value}
                              onChange={(event) => updateWeight(criterion.id, event.target.value)}
                              className="input py-1.5 pr-7 text-right text-xs font-bold"
                            />
                            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">%</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => openEdit(criterion)} className="rounded-lg p-2 text-slate-400 hover:bg-leaf-50 hover:text-leaf-700" title="Edit kriteria">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(criterion)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Hapus kriteria">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50/80">
                  <td colSpan={3} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-500">Total bobot</td>
                  <td className="px-4 py-3">
                    <span className={cx('text-sm font-bold', valid ? 'text-leaf-700' : 'text-amber-600')}>{total}%</span>
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState icon={SlidersHorizontal} title="Belum ada kriteria" description="Tambahkan minimal satu kriteria untuk memulai perhitungan." action={<button type="button" className="btn-primary" onClick={openCreate}>Tambah kriteria</button>} />
      )}

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-[11px] leading-relaxed text-sky-800">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Bobot individual dapat diubah langsung pada kolom bobot. Tombol <span className="font-bold">Simpan Bobot</span> hanya aktif
        jika ada perubahan, dan seluruh nilai divalidasi tepat 100% oleh server.
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !savingForm && setModalOpen(false)}
        title={editing ? `Edit ${editing.code} · ${editing.name}` : 'Tambah Kriteria Baru'}
        subtitle={editing ? 'Perubahan nama, deskripsi, dan atribut tidak mengubah skor matriks.' : `Kode kriteria dibuat otomatis. Sisa kapasitas bobot: ${remaining}%.`}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)} disabled={savingForm}>Batal</button>
            <button type="submit" form="criteria-form" className="btn-primary" disabled={savingForm}>
              {savingForm ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {savingForm ? 'Menyimpan...' : 'Simpan kriteria'}
            </button>
          </div>
        }
      >
        <form id="criteria-form" onSubmit={saveCriterion} className="space-y-4" noValidate>
          {formError ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">{formError}</div> : null}
          <Field label="Nama kriteria" required>
            <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="input" placeholder="Contoh: Kecocokan Intensitas Cahaya" />
          </Field>
          <Field label="Deskripsi" hint="Jelaskan bagaimana kriteria ini dinilai pada skala 1–5.">
            <textarea rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="input resize-none" placeholder="Kesesuaian kebutuhan cahaya tanaman dengan kondisi ruangan..." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Bobot (%)" required hint={editing ? 'Total keseluruhan tidak boleh melebihi 100%.' : `Sisa kapasitas ${remaining}%.`}>
              <input type="number" min={0} max={100} step={1} value={form.weight} onChange={(event) => setForm((current) => ({ ...current, weight: event.target.value }))} className="input" />
            </Field>
            <Field label="Atribut" required hint="Benefit: semakin tinggi semakin baik.">
              <select value={form.attribute} onChange={(event) => setForm((current) => ({ ...current, attribute: event.target.value }))} className="input">
                <option value="benefit">Benefit (↑)</option>
                <option value="cost">Cost (↓)</option>
              </select>
            </Field>
          </div>
          {!editing && Number(form.weight) > remaining ? (
            <p className="text-xs font-medium text-amber-600">Bobot melebihi sisa kapasitas. Kurangi bobot kriteria lain terlebih dahulu.</p>
          ) : null}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeCriterion}
        title="Hapus kriteria?"
        description={`Kriteria ${deleteTarget?.code} — ${deleteTarget?.name} beserta seluruh skor tanaman pada kriteria ini akan dihapus. Pastikan bobot tersisa dapat disesuaikan kembali.`}
        loading={deleting}
      />
    </div>
  );
}
