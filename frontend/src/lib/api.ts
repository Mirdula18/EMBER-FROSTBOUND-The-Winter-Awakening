import { getAccessToken } from './auth';
import { env, isMockMode } from './env';
import { MockApiError, mockRequest } from './mock';
import type {
  ActivitiesResponse,
  ActivityRecord,
  ApiError,
  CompleteRunBody,
  CompleteRunResponse,
  CreatePlayerBody,
  CreatureId,
  CreaturesResponse,
  GameConfig,
  HealthResponse,
  LogActivityBody,
  LogActivityResponse,
  MissionId,
  RestoreResponse,
  SnapshotResponse,
  StartRunResponse,
  StructureId,
  WorldResponse,
} from './types';

const BASE = env.apiUrl.replace(/\/$/, '');

export { isMockMode };

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function api<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  if (isMockMode) {
    try {
      return await mockRequest<T>(path, init);
    } catch (error) {
      if (error instanceof MockApiError) {
        throw new ApiRequestError(error.status, error.code, error.message, error.details);
      }
      throw error;
    }
  }

  const headers = new Headers(init.headers);
  if (!headers.has('content-type')) headers.set('content-type', 'application/json');

  if (auth) {
    const token = await getAccessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = (body as ApiError).error ?? {
      code: `HTTP_${res.status}`,
      message: 'The blizzard interrupted the signal. Try again.',
    };
    throw new ApiRequestError(res.status, error.code, error.message, error.details);
  }

  return body as T;
}

export const Api = {
  health: () => api<HealthResponse>('/health', {}, false),
  config: () => api<GameConfig>('/config', {}, false),
  me: () => api<SnapshotResponse>('/players/me'),
  createPlayer: (body: CreatePlayerBody) =>
    api<SnapshotResponse>('/players', { method: 'POST', body: JSON.stringify(body) }),
  logActivity: (body: LogActivityBody) =>
    api<LogActivityResponse>('/activities', { method: 'POST', body: JSON.stringify(body) }),
  activities: (limit = 20) => api<ActivitiesResponse>(`/activities?limit=${limit}`),
  world: () => api<WorldResponse>('/world'),
  startRun: (missionId: MissionId) =>
    api<StartRunResponse>(`/expeditions/${missionId}/start`, { method: 'POST' }),
  completeRun: (missionId: MissionId, body: CompleteRunBody) =>
    api<CompleteRunResponse>(`/expeditions/${missionId}/complete`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  creatures: () => api<CreaturesResponse>('/creatures'),
  equip: (creatureId: CreatureId) =>
    api<SnapshotResponse>(`/creatures/${creatureId}/equip`, { method: 'POST' }),
  restore: (structureId: StructureId, expectedStage: number) =>
    api<RestoreResponse>(`/structures/${structureId}/restore`, {
      method: 'POST',
      body: JSON.stringify({ expectedStage }),
    }),
};

export type { ActivityRecord };
