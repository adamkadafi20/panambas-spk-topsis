import { Link } from 'react-router-dom';
import { ArrowUpRight, Droplets, Heart, PawPrint, ShieldAlert, Sun, Wrench } from 'lucide-react';
import PlantImage from './PlantImage';
import { Badge, cx } from './ui';
import { CARE_LABELS, LIGHT_LABELS, SIZE_LABELS, WATER_LABELS } from '../lib/constants';
import { rupiah } from '../lib/format';

export default function PlantCard({ plant, favorite = false, onToggleFavorite, href, showFavorite = true }) {
  const target = href || `/app/katalog/${plant.slug}`;
  const careTone = plant.care === 'easy' ? 'leaf' : plant.care === 'medium' ? 'amber' : 'rose';

  return (
    <div className="card card-hover group overflow-hidden">
      <div className="relative">
        <Link to={target} className="block">
          <PlantImage src={plant.image} alt={plant.name} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.02]" />
        </Link>
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="dark">{plant.category}</Badge>
          {plant.petSafe ? (
            <Badge tone="leaf" icon={PawPrint}>Pet friendly</Badge>
          ) : (
            <Badge tone="rose" icon={ShieldAlert}>Tidak pet friendly</Badge>
          )}
        </div>
        {showFavorite && onToggleFavorite ? (
          <button
            type="button"
            onClick={() => onToggleFavorite(plant)}
            title={favorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}
            className={cx(
              'absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border backdrop-blur transition',
              favorite
                ? 'border-rose-200 bg-rose-500 text-white'
                : 'border-white/60 bg-white/85 text-slate-500 hover:bg-white hover:text-rose-500'
            )}
          >
            <Heart className={cx('h-4 w-4', favorite && 'fill-current')} />
          </button>
        ) : null}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={target} className="block">
              <h3 className="truncate font-display text-[15px] font-semibold text-ink-900 transition group-hover:text-leaf-700">
                {plant.name}
              </h3>
            </Link>
            <p className="mt-0.5 truncate text-xs italic text-slate-400">{plant.latinName}</p>
          </div>
          <p className="shrink-0 font-display text-sm font-bold text-leaf-700">{rupiah(plant.price)}</p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5" title="Kebutuhan cahaya">
            <Sun className="h-3.5 w-3.5 text-amber-500" /> {LIGHT_LABELS[plant.light]}
          </span>
          <span className="flex items-center gap-1.5" title="Frekuensi penyiraman">
            <Droplets className="h-3.5 w-3.5 text-sky-500" /> {WATER_LABELS[plant.water]}
          </span>
          <span className="flex items-center gap-1.5" title="Tingkat perawatan">
            <Wrench className="h-3.5 w-3.5 text-violet-500" /> {CARE_LABELS[plant.care]}
          </span>
          <span className="flex items-center gap-1.5" title="Ukuran tanaman">
            <ArrowUpRight className="h-3.5 w-3.5 text-leaf-500" /> {SIZE_LABELS[plant.size]}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <Badge tone={careTone}>Perawatan {CARE_LABELS[plant.care]}</Badge>
          <Link to={target} className="inline-flex items-center gap-1 text-xs font-bold text-ink-800 hover:text-leaf-700">
            Lihat detail <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
