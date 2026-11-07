import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function useFavorites() {
  const toast = useToast();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/favorites');
      setFavorites(data.favorites);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const ids = useMemo(() => new Set(favorites.map((plant) => plant.id)), [favorites]);

  const toggle = useCallback(
    async (plant) => {
      const exists = ids.has(plant.id);
      setPendingId(plant.id);
      try {
        if (exists) {
          await api.del(`/favorites/${plant.id}`);
          setFavorites((current) => current.filter((item) => item.id !== plant.id));
          toast.success(`${plant.name} dihapus dari favorit.`);
        } else {
          await api.post(`/favorites/${plant.id}`);
          setFavorites((current) => [{ ...plant }, ...current]);
          toast.success(`${plant.name} ditambahkan ke favorit.`);
        }
      } catch (error) {
        toast.error(error.message);
      } finally {
        setPendingId(null);
      }
    },
    [ids, toast]
  );

  return { favorites, ids, toggle, loading, pendingId, reload: load, setFavorites };
}
