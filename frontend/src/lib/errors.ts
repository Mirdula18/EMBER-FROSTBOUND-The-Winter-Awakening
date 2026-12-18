import { ApiRequestError } from './api';

export function apiErrorMessage(error: unknown, fallback = 'The blizzard interrupted the signal. Try again.'): string {
  return error instanceof ApiRequestError ? error.message : fallback;
}
