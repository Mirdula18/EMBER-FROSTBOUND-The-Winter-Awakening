// Public VITE_* identifiers only. Never put secrets here.
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '',
  awsRegion: import.meta.env.VITE_AWS_REGION ?? '',
  userPoolId: import.meta.env.VITE_USER_POOL_ID ?? '',
  userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID ?? '',
  assetBaseUrl: import.meta.env.VITE_ASSET_BASE_URL || '/',
} as const;

// DECISION: VITE_USE_MOCKS=1, or dev with no API URL, uses local persistence
// so the UI is reviewable before the deployed API exists.
export const isMockMode =
  import.meta.env.VITE_USE_MOCKS === '1' || (import.meta.env.DEV && !env.apiUrl);
