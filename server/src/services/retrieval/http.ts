import { AppError } from '../../utils/AppError';

const DEFAULT_TIMEOUT_MS = 12000;

export const fetchJson = async <T>(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError('Upstream retrieval request failed', 502, {
        url,
        status: response.status,
      });
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new AppError('Upstream retrieval request timed out', 504, { url, timeoutMs });
    }

    throw new AppError('Failed to fetch upstream retrieval data', 502, {
      url,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  } finally {
    clearTimeout(timeout);
  }
};
