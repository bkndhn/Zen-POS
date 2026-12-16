import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/** Whether the shop has automatic collection switched on for online orders and for walk-in bills. */
export function useGatewayChannels() {
  const { profile } = useAuth() as any;
  const enabled = !!profile?.id && profile?.role !== 'super_admin';
  const { data } = useQuery({
    queryKey: ['gateway-channels', profile?.id],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('get_gateway_channels');
      if (error) throw error;
      return { online: data?.online === true, walkin: data?.walkin === true };
    },
  });
  return data ?? { online: false, walkin: false };
}
