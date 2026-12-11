
import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { cachedFetch, CACHE_KEYS, dataCache } from '@/utils/cacheUtils';

interface MostSoldItem {
  id: string;
  name: string;
  category: string;
  price: number;
  total_quantity: number;
  total_revenue: number;
  image_url?: string;
}

export const useMostSoldItems = (limit: number = 10) => {
  const { profile, adminProfileId } = useAuth();
  const cacheKey = `${CACHE_KEYS.MOST_SOLD_ITEMS}:order-only:${adminProfileId}:${profile?.user_id}`;
  const [mostSoldItems, setMostSoldItems] = useState<MostSoldItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMostSoldItems = async (): Promise<MostSoldItem[]> => {
    const { data, error } = await supabase.rpc('get_popular_order_items', { p_limit: limit });
    if (error) throw error;
    return (Array.isArray(data) ? data : []) as unknown as MostSoldItem[];
  };

  const loadMostSoldItems = async () => {
    try {
      setLoading(true);
      const items = await cachedFetch(
        cacheKey,
        fetchMostSoldItems,
        5 * 60 * 1000 // 5 minutes cache
      );
      setMostSoldItems(items);
    } catch (error) {
      console.error('Error fetching most sold items:', error);
      setMostSoldItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMostSoldItems();

    // Subscribe to cache changes
    const unsubscribe = dataCache.subscribe(cacheKey, () => {
      const cached = dataCache.get<MostSoldItem[]>(cacheKey);
      if (cached) {
        setMostSoldItems(cached);
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [cacheKey]);

  const refreshMostSoldItems = () => {
    dataCache.invalidate(cacheKey);
    loadMostSoldItems();
  };

  return {
    mostSoldItems,
    loading,
    refreshMostSoldItems
  };
};
