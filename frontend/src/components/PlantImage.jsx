import { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';
import { cx } from './ui';

export default function PlantImage({ src, alt = 'Tanaman', className = '', iconClass = 'h-10 w-10' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={cx('relative overflow-hidden bg-gradient-to-br from-leaf-100 via-leaf-50 to-emerald-100', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 text-leaf-500"
          role="img"
          aria-label={`${alt}: foto belum tersedia`}
          title="Foto belum tersedia"
        >
          <Leaf className={iconClass} strokeWidth={1.4} />
          <span className="text-[10px] font-semibold uppercase tracking-widest text-leaf-600/70">Panambas</span>
        </div>
      )}
    </div>
  );
}
