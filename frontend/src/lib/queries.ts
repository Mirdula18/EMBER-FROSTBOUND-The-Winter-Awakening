import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Api, ApiRequestError } from './api';
import type { PlayerSnapshot } from './types';

export const snapshotKey = ['snapshot'] as const;
export const configKey = ['config'] as const;

export function useGameConfig() {
  return useQuery({
    queryKey: configKey,
    queryFn: Api.config,
    staleTime: Infinity,
  });
}

export function useSnapshot() {
  return useQuery({
    queryKey: snapshotKey,
    queryFn: async () => (await Api.me()).snapshot,
    retry: (failureCount, error) =>
      error instanceof ApiRequestError && error.code === 'PLAYER_NOT_FOUND'
        ? false
        : failureCount < 2,
  });
}

export function useGameMutation<TArgs, TRes extends { snapshot: PlayerSnapshot }>(
  mutationFn: (args: TArgs) => Promise<TRes>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (response) => {
      queryClient.setQueryData<PlayerSnapshot>(snapshotKey, response.snapshot);
    },
  });
}
