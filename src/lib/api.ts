type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string;
  cookieSession?: boolean;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const baseUrl = (__DEV__
    ? process.env.EXPO_PUBLIC_API_URL_DEVELOPMENT
    : process.env.EXPO_PUBLIC_API_URL_PRODUCTION
  )?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new ApiError('The service is temporarily unavailable. Please try again later.', 0);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
        ...(options.cookieSession ? { 'X-BGE-Session-Transport': 'cookie' } : {}),
      },
      credentials: options.cookieSession ? 'include' : 'same-origin',
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError('Unable to connect right now. Check your internet connection and try again.', 0);
  }

  if (response.status === 204) return undefined as T;

  let payload: { error?: string } & Record<string, unknown>;
  try {
    payload = (await response.json()) as { error?: string } & Record<string, unknown>;
  } catch {
    throw new ApiError('The service returned an unexpected response. Please try again.', response.status);
  }
  if (!response.ok) {
    throw new ApiError(
      response.status >= 500
        ? 'Something went wrong. Please try again later.'
        : payload.error ?? 'The request could not be completed. Please try again.',
      response.status,
    );
  }
  return payload as T;
}
