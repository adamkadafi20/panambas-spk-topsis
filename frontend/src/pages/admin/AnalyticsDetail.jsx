import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileChartColumn, Mail, PawPrint, UserRound } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, EmptyState, Loading, PageHeader } from '../../components/ui';
import { formatDate, rupiah } from '../../lib/format';
import {
  AREA_LABELS,
  EXPERIENCE_LABELS,
  HUMIDITY_LABELS,
  LIGHT_LABELS,
  WATER_LABELS,
} from '../../lib/constants';
import { buildTopsisDetail } from '../../lib/topsisDetail';
import TopsisCalculationDetail from '../../components/topsis/TopsisCalculationDetail';

/**
 * Detail laporan admin memakai endpoint admin-only dan komponen perhitungan
 * yang sama dengan halaman customer. Tidak ada perhitungan ulang di sini.
 */
export default function AnalyticsDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Detail Laporan Konsultasi · Panambas';
    let active = true;
    setLoading(true);
    api
      .get(`/analytics/reports/${id}`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => active && setError(err.status === 404 ? 'Riwayat konsultasi telah dihapus atau tidak ditemukan.' : err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const detail = useMemo(() => (data ? buildTopsisDetail(data.calculation) : null), [data]);

  if (loading) return <Loading label="Memuat detail laporan konsultasi..." />;
  if (error || !data || !detail) {
    return (
      <EmptyState
        icon={FileChartColumn}
        title="Detail laporan tidak dapat dimuat"
        description={error || 'Data konsultasi tidak tersedia.'}
        action={<Link to="/admin/analitik" className="btn-secondary">Kembali ke analitik</Link>}
      />
    );
  }

  const { consultation } = data;
  const preferences = consultation.preferences || consultation;

  return (
    <div>
      <PageHeader
        eyebrow="Analitik & Laporan"
        title="Detail Laporan Konsultasi"
        description="Riwayat perhitungan ditampilkan dari snapshot saat konsultasi dibuat. Perubahan kriteria terbaru tidak memengaruhi angka di bawah."
        actions={
          <Link to="/admin/analitik" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Kembali ke analitik
          </Link>
        }
      />

      <section className="card mb-4 p-4 sm:p-5" aria-label="Identitas dan preferensi pelanggan">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink-900">
              <UserRound className="h-4 w-4 text-leaf-700" /> {consultation.userName}
            </p>
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              <Mail className="h-3.5 w-3.5" /> {consultation.userEmail}
            </p>
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              <CalendarDays className="h-3.5 w-3.5" /> {formatDate(consultation.createdAt, true)}
            </p>
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              <PawPrint className="h-3.5 w-3.5" />
              {preferences.petOwner ? 'Memiliki hewan peliharaan' : 'Tanpa hewan peliharaan'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Preferensi konsultasi</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="slate">{LIGHT_LABELS[preferences.light] || preferences.light}</Badge>
              <Badge tone="slate">{preferences.temperature}°C</Badge>
              <Badge tone="slate">{HUMIDITY_LABELS[preferences.humidity] || preferences.humidity}</Badge>
              <Badge tone="slate">{AREA_LABELS[preferences.area] || preferences.area}</Badge>
              <Badge tone="slate">{WATER_LABELS[preferences.water] || preferences.water}</Badge>
              <Badge tone="slate">{EXPERIENCE_LABELS[preferences.experience] || preferences.experience}</Badge>
              <Badge tone="slate">Anggaran {rupiah(preferences.budget)}</Badge>
            </div>
            {preferences.notes ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                <span className="font-semibold text-ink-800">Catatan:</span> {preferences.notes}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <TopsisCalculationDetail
        detail={detail}
        consultation={consultation}
        backTo="/admin/analitik"
        backLabel="Kembali ke analitik"
      />
    </div>
  );
}
