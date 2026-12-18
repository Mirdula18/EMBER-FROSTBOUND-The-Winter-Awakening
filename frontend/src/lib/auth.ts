import { Amplify } from 'aws-amplify';
import { fetchAuthSession } from 'aws-amplify/auth';
import { env } from './env';

let configured = false;

if (env.userPoolId && env.userPoolClientId) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: env.userPoolId,
        userPoolClientId: env.userPoolClientId,
        loginWith: { email: true },
      },
    },
  });
  configured = true;
}

export function isAuthConfigured(): boolean {
  return configured;
}

export async function getAccessToken(): Promise<string | null> {
  if (!configured) return null;

  try {
    const { tokens } = await fetchAuthSession();
    return tokens?.accessToken?.toString() ?? null;
  } catch {
    return null;
  }
}
