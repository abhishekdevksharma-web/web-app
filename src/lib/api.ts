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
    throw new ApiError('Set EXPO_PUBLIC_API_URL_DEVELOPMENT or EXPO_PUBLIC_API_URL_PRODUCTION to the reachable BGE backend address.', 0);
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
    throw new ApiError(`Cannot reach the BGE backend at ${baseUrl}. Check the server and device network.`, 0);
  }

  if (response.status === 204) return undefined as T;

  let payload: { error?: string } & Record<string, unknown>;
  try {
    payload = (await response.json()) as { error?: string } & Record<string, unknown>;
  } catch {
    throw new ApiError('The backend returned an unreadable response.', response.status);
  }
  if (!response.ok) {
    throw new ApiError(payload.error ?? 'The backend could not complete this request.', response.status);
  }
  return payload as T;
}
