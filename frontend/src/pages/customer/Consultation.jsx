import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  Droplets,
  Info,
  Loader2,
  PawPrint,
  Ruler,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  WandSparkles,
  Wind,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, Field, PageHeader, ProgressBar, Toggle, cx } from '../../components/ui';
import {
  AREA_LABELS,
  AREA_OPTIONS,
  EXPERIENCE_LABELS,
  EXPERIENCE_OPTIONS,
  HUMIDITY_LABELS,
  HUMIDITY_OPTIONS,
  LIGHT_LABELS,
  LIGHT_OPTIONS,
  WATER_LABELS,
  WATER_OPTIONS,
} from '../../lib/constants';
import { rupiah } from '../../lib/format';

const STEPS = [
  { title: 'Kondisi Ruangan', description: 'Cahaya, suhu, kelembapan & area' },
  { title: 'Rutinitas', description: 'Penyiraman, pengalaman & anggaran' },
  { title: 'Hewan & Catatan', description: 'Hewan peliharaan dan detail tambahan' },
  { title: 'Review', description: 'Periksa sebelum diproses' },
];

const BUDGET_PRESETS = [100000, 150000, 250000, 500000, 1000000];

function OptionGrid({ options, value, onChange, columns = 'sm:grid-cols-2' }) {
  return (
    <div className={cx('grid gap-2', columns)}>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cx(
              'flex items-start gap-3 rounded-xl border p-3 text-left transition',
              active
                ? 'border-leaf-500 bg-leaf-50 ring-2 ring-leaf-500/10'
                : 'border-slate-200 bg-white hover:border-leaf-200 hover:bg-slate-50'
            )}
          >
            <span className={cx('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border', active ? 'border-leaf-600 bg-leaf-600 text-white' : 'border-slate-300')}>
              {active ? <Check className="h-3 w-3" /> : null}
            </span>
            <span>
              <span className="block text-xs font-semibold text-ink-800">{option.label}</span>
              {option.hint ? <span className="mt-0.5 block text-[10px] text-slate-400">{option.hint}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function Consultation() {
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [form, setForm] = useState({
    light: 'bright',
    temperature: 27,
    humidity: 'medium',
    area: 'medium',
    water: 'weekly',
    experience: 'beginner',
    budget: 200000,
    petOwner: false,
    notes: '',
    photo: '',
  });
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    document.title = 'Konsultasi · Panambas';
  }, []);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError('');
  };

  const validateStep = (index) => {
    const next = {};
    if (index === 0) {
      if (!LIGHT_OPTIONS.some((item) => item.value === form.light)) next.light = 'Pilih intensitas cahaya.';
      if (!Number.isFinite(Number(form.temperature)) || Number(form.temperature) < 10 || Number(form.temperature) > 45) {
        next.temperature = 'Suhu harus antara 10°C dan 45°C.';
      }
      if (!HUMIDITY_OPTIONS.some((item) => item.value === form.humidity)) next.humidity = 'Pilih kelembapan ruangan.';
      if (!AREA_OPTIONS.some((item) => item.value === form.area)) next.area = 'Pilih ukuran area.';
    }
    if (index === 1) {
      if (!WATER_OPTIONS.some((item) => item.value === form.water)) next.water = 'Pilih frekuensi penyiraman.';
      if (!EXPERIENCE_OPTIONS.some((item) => item.value === form.experience)) next.experience = 'Pilih pengalaman merawat.';
      if (!Number.isFinite(Number(form.budget)) || Number(form.budget) < 10000) next.budget = 'Anggaran minimal Rp 10.000.';
    }
    if (index === 2 && form.notes.length > 1000) next.notes = 'Catatan maksimal 1000 karakter.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    const next = Math.min(step + 1, STEPS.length - 1);
    setStep(next);
    setMaxStep((current) => Math.max(current, next));
  };

  const goTo = (index) => {
    if (index <= maxStep) setStep(index);
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa gambar.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 2 MB.');
      return;
    }
    setUploading(true);
    try {
      const data = await api.upload(file);
      update('photo', data.url);
      toast.success('Foto ruangan berhasil diunggah.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2)) {
      setStep(0);
      return;
    }
    if (!agreed) {
      setServerError('Centang pernyataan persetujuan sebelum memproses konsultasi.');
      return;
    }
    setSubmitting(true);
    setServerError('');
    try {
      const data = await api.post('/consultations', form);
      toast.success('Konsultasi berhasil diproses!');
      navigate(`/app/hasil/${data.consultationId}`, { replace: true });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const summary = useMemo(
    () => [
      { icon: Sun, label: 'Cahaya', value: LIGHT_LABELS[form.light] },
      { icon: Thermometer, label: 'Suhu', value: `${form.temperature}°C` },
      { icon: Wind, label: 'Kelembapan', value: HUMIDITY_LABELS[form.humidity] },
      { icon: Ruler, label: 'Area', value: AREA_LABELS[form.area] },
      { icon: Droplets, label: 'Siram', value: WATER_LABELS[form.water] },
      { icon: Wrench, label: 'Pengalaman', value: EXPERIENCE_LABELS[form.experience] },
      { icon: Sparkles, label: 'Anggaran', value: rupiah(form.budget) },
      { icon: PawPrint, label: 'Hewan', value: form.petOwner ? 'Ada hewan peliharaan' : 'Tidak ada' },
    ],
    [form]
  );

  return (
    <div>
      <PageHeader
        eyebrow="Langkah 1 dari 4"
        title="Konsultasi Preferensi"
        description="Jawab kondisi ruangan dan rutinitas Anda. Sistem akan menghitung kecocokan tanaman dengan metode TOPSIS secara transparan."
        actions={<Badge tone="leaf" icon={WandSparkles}>4 langkah · ± 2 menit</Badge>}
      />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_0.55fr]">
        <div>
          <div className="card mb-5 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              {STEPS.map((item, index) => {
                const active = index === step;
                const done = index < maxStep || (index < step && index !== step);
                return (
                  <div key={item.title} className="flex flex-1 items-center gap-2 last:flex-none">
                    <button
                      type="button"
                      onClick={() => goTo(index)}
                      disabled={index > maxStep}
                      className={cx('flex items-center gap-2.5 text-left', index <= maxStep ? 'cursor-pointer' : 'cursor-not-allowed')}
                    >
                      <span
                        className={cx(
                          'grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold transition',
                          active
                            ? 'bg-leaf-600 text-white shadow-[0_0_0_4px_rgba(34,197,94,0.12)]'
                            : done
                              ? 'bg-leaf-100 text-leaf-700'
                              : 'bg-slate-100 text-slate-400'
                        )}
                      >
                        {done && !active ? <Check className="h-4 w-4" /> : index + 1}
                      </span>
                      <span className="hidden sm:block">
                        <span className={cx('block text-[11px] font-semibold', active ? 'text-ink-900' : 'text-slate-500')}>{item.title}</span>
                        <span className="block text-[9px] text-slate-400">{item.description}</span>
                      </span>
                    </button>
                    {index < STEPS.length - 1 ? (
                      <span className={cx('hidden h-px flex-1 sm:block', index < step ? 'bg-leaf-400' : 'bg-slate-200')} />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mt-4" />
          </div>

          <div className="card p-5 sm:p-7">
            {step === 0 ? (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink-900">Bagaimana kondisi ruangan Anda?</h2>
                  <p className="mt-1 text-sm text-slate-500">Perkiraan saja sudah cukup. Ini membantu mencocokkan kebutuhan tanaman.</p>
                </div>

                <Field label="Intensitas cahaya" required error={errors.light}>
                  <OptionGrid options={LIGHT_OPTIONS} value={form.light} onChange={(value) => update('light', value)} />
                </Field>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Suhu ruangan (°C)" required error={errors.temperature}>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={10}
                        max={45}
                        value={form.temperature}
                        onChange={(event) => update('temperature', event.target.value)}
                        className={cx('input w-24 text-center font-bold', errors.temperature && 'input-error')}
                      />
                      <input
                        type="range"
                        min={10}
                        max={45}
                        value={Number(form.temperature) || 10}
                        onChange={(event) => update('temperature', Number(event.target.value))}
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-leaf-600"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Rentang normal ruangan tropis: 24–30°C.</p>
                  </Field>

                  <Field label="Kelembapan ruangan" required error={errors.humidity}>
                    <div className="grid grid-cols-3 gap-2">
                      {HUMIDITY_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => update('humidity', option.value)}
                          className={cx(
                            'rounded-xl border p-2.5 text-center transition',
                            form.humidity === option.value ? 'border-leaf-500 bg-leaf-50' : 'border-slate-200 hover:border-leaf-200'
                          )}
                        >
                          <span className="block text-xs font-semibold text-ink-800">{option.label}</span>
                          <span className="block text-[10px] text-slate-400">{option.hint}</span>
                        </button>
                      ))}
                    </div>
                  </Field>
                </div>

                <Field label="Ukuran area penempatan" required error={errors.area}>
                  <div className="grid grid-cols-3 gap-2">
                    {AREA_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => update('area', option.value)}
                        className={cx(
                          'rounded-xl border p-3 text-center transition',
                          form.area === option.value ? 'border-leaf-500 bg-leaf-50 ring-2 ring-leaf-500/10' : 'border-slate-200 hover:border-leaf-200'
                        )}
                      >
                        <span className="block text-xs font-semibold text-ink-800">{option.label}</span>
                        <span className="block text-[10px] text-slate-400">{option.hint}</span>
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink-900">Rutinitas dan anggaran</h2>
                  <p className="mt-1 text-sm text-slate-500">Semakin jujur, semakin akurat rekomendasi yang diberikan.</p>
                </div>

                <Field label="Seberapa sering Anda bisa menyiram?" required error={errors.water}>
                  <OptionGrid options={WATER_OPTIONS} value={form.water} onChange={(value) => update('water', value)} />
                </Field>

                <Field label="Pengalaman merawat tanaman" required error={errors.experience}>
                  <OptionGrid options={EXPERIENCE_OPTIONS} value={form.experience} onChange={(value) => update('experience', value)} columns="sm:grid-cols-3" />
                </Field>

                <Field label="Anggaran pembelian" required error={errors.budget}>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
                    <input
                      type="number"
                      min={10000}
                      step={10000}
                      value={form.budget}
                      onChange={(event) => update('budget', event.target.value)}
                      className={cx('input pl-10 font-semibold', errors.budget && 'input-error')}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => update('budget', preset)}
                        className={cx(
                          'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                          Number(form.budget) === preset ? 'border-leaf-400 bg-leaf-100 text-leaf-800' : 'border-slate-200 text-slate-500 hover:border-leaf-300'
                        )}
                      >
                        {rupiah(preset)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">Tanaman dengan harga hingga 25% di atas anggaran tetap dipertimbangkan sebagai opsi.</p>
                </Field>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink-900">Hewan peliharaan dan catatan</h2>
                  <p className="mt-1 text-sm text-slate-500">Keamanan hewan peliharaan menjadi filter kelayakan sebelum perhitungan TOPSIS.</p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-700">
                        <PawPrint className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink-900">Saya memiliki hewan peliharaan</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          Tanaman yang tidak aman bagi kucing/anjing akan otomatis dikecualikan dari ranking.
                        </p>
                      </div>
                    </div>
                    <Toggle checked={form.petOwner} onChange={(value) => update('petOwner', value)} />
                  </div>
                  {form.petOwner ? (
                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Filter hewan aktif. Calathea, Spider Plant, dan Snake Plant tetap menjadi kandidat aman.
                    </div>
                  ) : null}
                </div>

                <Field label="Deskripsi tambahan kondisi ruangan" error={errors.notes} hint={`${form.notes.length}/1000 karakter`}>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={form.notes}
                    onChange={(event) => update('notes', event.target.value)}
                    className={cx('input resize-none', errors.notes && 'input-error')}
                    placeholder="Contoh: ruang tamu dekat jendela barat, ada kucing, AC menyala saat siang..."
                  />
                </Field>

                <div>
                  <p className="label">Foto ruangan <span className="font-normal normal-case text-slate-400">(opsional)</span></p>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                  {form.photo ? (
                    <div className="relative overflow-hidden rounded-2xl border border-slate-200">
                      <img src={form.photo} alt="Foto ruangan" className="h-44 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => update('photo', '')}
                        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-rose-600 shadow-sm hover:bg-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 py-8 text-slate-400 transition hover:border-leaf-300 hover:bg-leaf-50/40 hover:text-leaf-700"
                    >
                      {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
                      <span className="text-xs font-semibold">{uploading ? 'Mengunggah...' : 'Unggah foto ruangan'}</span>
                      <span className="text-[10px]">JPG/PNG maks. 2 MB</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink-900">Periksa kembali preferensi Anda</h2>
                  <p className="mt-1 text-sm text-slate-500">Data ini akan disimpan sebagai riwayat konsultasi dan dihitung dengan bobot kriteria saat ini.</p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {summary.map((item) => (
                    <div key={item.label} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-leaf-700 shadow-sm">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
                        <p className="truncate text-xs font-semibold text-ink-800">{item.value}</p>
                      </div>
                      <button type="button" onClick={() => goTo(item.label === 'Siram' || item.label === 'Pengalaman' || item.label === 'Anggaran' ? 1 : item.label === 'Hewan' ? 2 : 0)} className="ml-auto text-[10px] font-bold text-leaf-700 hover:underline">
                        Ubah
                      </button>
                    </div>
                  ))}
                </div>

                {form.notes ? (
                  <div className="rounded-xl border border-slate-100 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Catatan tambahan</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{form.notes}</p>
                  </div>
                ) : null}

                {form.photo ? (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Foto ruangan</p>
                    <img src={form.photo} alt="Foto ruangan" className="mt-1.5 h-40 w-full max-w-sm rounded-xl border border-slate-200 object-cover" />
                  </div>
                ) : null}

                <div className="rounded-2xl border border-leaf-200 bg-leaf-50/70 p-4">
                  <p className="flex items-center gap-2 text-xs font-bold text-leaf-900">
                    <WandSparkles className="h-4 w-4" /> Cara sistem memproses
                  </p>
                  <ol className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-leaf-900/75">
                    <li>1. Filter kelayakan: anggaran (batas +25%) dan keamanan hewan peliharaan.</li>
                    <li>2. Skor dasar admin digabung dengan skor kecocokan preferensi Anda.</li>
                    <li>3. Normalisasi, pembobotan 8 kriteria, lalu perhitungan jarak solusi ideal.</li>
                    <li>4. Ranking akhir berdasarkan nilai preferensi TOPSIS.</li>
                  </ol>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5">
                  <input type="checkbox" checked={agreed} onChange={(event) => { setAgreed(event.target.checked); setServerError(''); }} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-leaf-600 focus:ring-leaf-500" />
                  <span className="text-xs leading-relaxed text-slate-600">
                    Saya memahami hasil rekomendasi bersifat simulasi pendukung keputusan dan tetap perlu mempertimbangkan kondisi nyata tanaman.
                  </span>
                </label>

                {serverError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700">
                    {serverError}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="mt-7 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0 || submitting} className="btn-secondary">
                <ChevronLeft className="h-4 w-4" /> Sebelumnya
              </button>
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={goNext} className="btn-primary">
                  Lanjutkan <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" onClick={submit} disabled={submitting} className="btn-primary">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {submitting ? 'Menghitung TOPSIS...' : 'Proses Rekomendasi'}
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-5 xl:sticky xl:top-24">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-ink-900">Ringkasan preferensi</h3>
              <Badge tone="leaf">{step + 1}/4</Badge>
            </div>
            <div className="mt-4 space-y-2">
              {summary.map((item) => (
                <div key={item.label} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                  <item.icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="flex-1 text-[11px] text-slate-500">{item.label}</span>
                  <span className="max-w-[130px] truncate text-[11px] font-semibold text-ink-800">{item.value}</span>
                </div>
              ))}
            </div>
            <div className={cx('mt-4 flex items-start gap-2 rounded-xl p-3 text-[10px] leading-relaxed', form.petOwner ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-500')}>
              <PawPrint className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {form.petOwner
                ? 'Filter hewan aktif — tanaman toksik tidak akan masuk ranking.'
                : 'Tidak ada filter hewan. Tanaman toksik tetap dapat muncul dengan peringatan.'}
            </div>
          </div>

          <div className="rounded-2xl bg-ink-950 p-5 text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-500/15 text-leaf-300">
              <WandSparkles className="h-4 w-4" />
            </span>
            <p className="mt-3 font-display text-sm font-semibold">Kenapa TOPSIS?</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
              TOPSIS memilih alternatif yang paling dekat dengan solusi ideal dan paling jauh dari solusi terburuk.
              Hasilnya berupa ranking yang dapat dipertanggungjawabkan, bukan rekomendasi acak.
            </p>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-leaf-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> 8 kriteria berbobot 100%
            </div>
          </div>

          <p className="px-1 text-[10px] leading-relaxed text-slate-400">
            Data konsultasi disimpan pada database MySQL dan dapat dilihat kembali di halaman Riwayat.
          </p>
        </aside>
      </div>
    </div>
  );
}
