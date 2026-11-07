import { CheckCircle2, Leaf, Sparkles } from 'lucide-react';

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-leaf-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-[30rem] w-[30rem] rounded-full bg-leaf-500/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#86efac 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-leaf-400 to-leaf-700 shadow-glow">
            <Leaf className="h-6 w-6 text-white" />
          </span>
          <div>
            <p className="font-display text-xl font-bold leading-none">Panambas</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-leaf-300/80">Plant Decision Lab</p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <span className="badge border border-leaf-400/20 bg-leaf-400/10 text-leaf-300">
            <Sparkles className="h-3 w-3" /> Metode TOPSIS · 8 Kriteria
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">
            Temukan tanaman indoor yang <span className="text-leaf-300">benar-benar cocok</span> untuk ruanganmu.
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/55">
            Sistem Pendukung Keputusan pemilihan tanaman hias indoor berdasarkan cahaya, suhu, kelembapan, ukuran,
            perawatan, anggaran, dan keamanan hewan peliharaan.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              ['8', 'Alternatif tanaman'],
              ['8', 'Kriteria penilaian'],
              ['4', 'Langkah konsultasi'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="font-display text-2xl font-bold text-leaf-300">{value}</p>
                <p className="mt-1 text-[11px] leading-snug text-white/45">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-[11px] text-white/35">
          <CheckCircle2 className="h-3.5 w-3.5 text-leaf-400" />
          Perhitungan transparan, dapat ditelusuri hingga matriks normalisasi terbobot.
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px] animate-fade-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900">
              <Leaf className="h-6 w-6 text-leaf-400" />
            </span>
            <div>
              <p className="font-display text-lg font-bold text-ink-900">Panambas</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-leaf-600">Plant Decision Lab</p>
            </div>
          </div>

          {children}
        </div>
      </section>
    </div>
  );
}
