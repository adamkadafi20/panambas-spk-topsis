import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Leaf, Sparkles } from 'lucide-react';
import useFavorites from '../../hooks/useFavorites';
import PlantCard from '../../components/PlantCard';
import { EmptyState, Loading, PageHeader } from '../../components/ui';

export default function Favorites() {
  const { favorites, ids, toggle, loading } = useFavorites();

  useEffect(() => {
    document.title = 'Favorit Tanaman · Panambas';
  }, []);

  if (loading) return <Loading label="Memuat favorit..." />;

  return (
    <div>
      <PageHeader
        eyebrow="Koleksi pribadi"
        title="Favorit Tanaman"
        description="Tanaman yang Anda simpan untuk dipertimbangkan kembali. Klik ikon hati untuk menghapus dari daftar."
        actions={
          favorites.length ? (
            <Link to="/app/katalog" className="btn-secondary">
              <Leaf className="h-4 w-4" /> Tambah dari katalog
            </Link>
          ) : null
        }
      />

      {favorites.length ? (
        <>
          <p className="mb-4 text-xs font-medium text-slate-500">{favorites.length} tanaman tersimpan</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {favorites.map((plant) => (
              <PlantCard key={plant.id} plant={plant} favorite={ids.has(plant.id)} onToggleFavorite={toggle} />
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          icon={Heart}
          title="Belum ada tanaman favorit"
          description="Simpan tanaman yang menarik perhatian Anda dari katalog, lalu bandingkan atau konsultasikan kebutuhannya."
          action={
            <Link to="/app/katalog" className="btn-primary">
              Jelajahi katalog <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      )}

      <div className="mt-8 flex flex-col items-start justify-between gap-3 rounded-2xl border border-leaf-100 bg-leaf-50/60 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-leaf-700">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-900">Sudah punya beberapa favorit?</p>
            <p className="text-xs text-slate-500">Bandingkan spesifikasinya berdampingan untuk memilih yang paling cocok.</p>
          </div>
        </div>
        <Link to="/app/perbandingan" className="btn-secondary shrink-0">Buka perbandingan</Link>
      </div>
    </div>
  );
}
