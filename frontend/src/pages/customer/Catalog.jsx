import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownUp,
  Filter,
  Leaf,
  PawPrint,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import PlantCard from '../../components/PlantCard';
import { Badge, EmptyState, Loading, PageHeader, cx } from '../../components/ui';
import useFavorites from '../../hooks/useFavorites';
import { CARE_OPTIONS } from '../../lib/constants';

const SORT_OPTIONS = [
  { value: 'name', label: 'Nama A–Z' },
  { value: 'priceAsc', label: 'Harga terendah' },
  { value: 'priceDesc', label: 'Harga tertinggi' },
  { value: 'newest', label: 'Terbaru' },
];

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ids, toggle } = useFavorites();
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    care: searchParams.get('care') || '',
    petSafe: searchParams.get('petSafe') === '1',
    sort: searchParams.get('sort') || 'name',
  });
  const [searchInput, setSearchInput] = useState(filters.search);
  const [plants, setPlants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Katalog Tanaman · Panambas';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchInput.trim() }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.category) params.set('category', filters.category);
    if (filters.care) params.set('care', filters.care);
    if (filters.petSafe) params.set('petSafe', '1');
    if (filters.sort) params.set('sort', filters.sort);
    setSearchParams(params, { replace: true });

    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/plants?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setPlants(data.plants);
        if (data.categories.length) setCategories(data.categories);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, setSearchParams]);

  const activeFilterCount = useMemo(
    () => [filters.search, filters.category, filters.care, filters.petSafe].filter(Boolean).length,
    [filters]
  );

  const reset = () => {
    setSearchInput('');
    setFilters({ search: '', category: '', care: '', petSafe: false, sort: 'name' });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Eksplorasi"
        title="Katalog Tanaman Hias Indoor"
        description="Delapan alternatif tanaman yang telah dinilai pada delapan kriteria TOPSIS. Gunakan filter untuk menemukan kandidat sesuai kebutuhan."
        actions={
          <Badge tone="leaf" icon={Leaf}>{plants.length} tanaman</Badge>
        }
      />

      <div className="card mb-6 p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari nama tanaman, nama latin, atau kategori..."
              className="input pl-10 pr-9"
            />
            {searchInput ? (
              <button type="button" onClick={() => setSearchInput('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="relative">
            <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={filters.category}
              onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
              className="input appearance-none pl-10"
            >
              <option value="">Semua kategori</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={filters.care}
              onChange={(event) => setFilters((current) => ({ ...current, care: event.target.value }))}
              className="input appearance-none pl-10"
            >
              <option value="">Semua perawatan</option>
              {CARE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>Perawatan {option.label}</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <ArrowDownUp className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={filters.sort}
              onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}
              className="input appearance-none pl-10"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilters((current) => ({ ...current, petSafe: !current.petSafe }))}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                filters.petSafe
                  ? 'border-leaf-300 bg-leaf-100 text-leaf-800'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-leaf-200'
              )}
            >
              <PawPrint className="h-3.5 w-3.5" /> Aman hewan peliharaan
            </button>
            {activeFilterCount ? (
              <button type="button" onClick={reset} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:text-rose-600">
                <RotateCcw className="h-3.5 w-3.5" /> Reset ({activeFilterCount})
              </button>
            ) : null}
          </div>
          <p className="text-xs text-slate-400">
            {loading ? 'Memuat...' : `${plants.length} tanaman ditemukan`}
          </p>
        </div>
      </div>

      {loading ? (
        <Loading label="Memuat katalog tanaman..." />
      ) : error ? (
        <EmptyState
          icon={Leaf}
          title="Katalog gagal dimuat"
          description={error}
          action={<button type="button" className="btn-primary" onClick={() => setFilters((current) => ({ ...current }))}>Coba lagi</button>}
        />
      ) : plants.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {plants.map((plant) => (
            <PlantCard key={plant.id} plant={plant} favorite={ids.has(plant.id)} onToggleFavorite={toggle} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Tidak ada tanaman yang cocok"
          description="Coba ubah kata kunci atau hapus beberapa filter untuk melihat pilihan lainnya."
          action={<button type="button" onClick={reset} className="btn-secondary">Reset filter</button>}
        />
      )}
    </div>
  );
}
