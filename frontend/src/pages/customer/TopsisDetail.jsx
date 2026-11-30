import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Calculator, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { EmptyState, Loading } from '../../components/ui';
import { buildTopsisDetail } from '../../lib/topsisDetail';
import TopsisCalculationDetail from '../../components/topsis/TopsisCalculationDetail';

/**
 * Halaman customer membungkus komponen detail yang sama dengan halaman admin.
 * Seluruh angka tetap berasal dari snapshot konsultasi, bukan perhitungan baru.
 */
export default function TopsisDetail() {
  const { id } = useParams();
  const location = useLocation();
  const isHistory = location.pathname.includes('riwayat');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Detail Perhitungan TOPSIS · Panambas';
    let active = true;
    setLoading(true);
    api
      .get(`/consultations/${id}`)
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

  if (loading) return <Loading label="Menyiapkan detail perhitungan TOPSIS..." />;
  if (error || !data || !detail) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Detail perhitungan tidak ditemukan"
        description={error || 'Snapshot perhitungan untuk konsultasi ini tidak tersedia.'}
        action={<Link to={isHistory ? '/app/riwayat' : '/app/konsultasi'} className="btn-secondary">Kembali</Link>}
      />
    );
  }

  return (
    <TopsisCalculationDetail
      detail={detail}
      consultation={data.consultation}
      backTo={`/app/hasil/${id}`}
      headerBackTo={isHistory ? '/app/riwayat' : `/app/hasil/${id}`}
      backLabel="Kembali ke hasil"
      footerActions={
        <Link to="/app/konsultasi" className="btn-primary btn-sm">
          <Calculator className="h-3.5 w-3.5" /> Konsultasi baru
        </Link>
      }
    />
  );
}
