import { useQuery } from '@tanstack/react-query';
import { appEnv } from '../../config/env';
import { mapsService } from '../../services/maps.service';

const DEFAULT_CENTER = [78.4867, 17.385];

export function useMapboxToken() {
  const envToken = appEnv.mapsApiKey?.startsWith('pk.') ? appEnv.mapsApiKey : '';

  const query = useQuery({
    queryKey: ['maps', 'config'],
    queryFn: mapsService.getConfig,
    enabled: !envToken,
    staleTime: Infinity,
    retry: false,
  });

  const token = envToken || query.data?.publicToken || '';
  const defaultCenter = query.data?.defaultCenter || DEFAULT_CENTER;

  return {
    token,
    isLoading: !envToken && query.isLoading,
    defaultCenter,
  };
}
