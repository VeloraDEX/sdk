import type { ExtraFetchParams, FetcherFunction } from '../../types';
import { FetcherError } from '../misc';

// @TODO may not work with node-fetch
type Fetch = typeof fetch;

export const constructFetcher =
  (
    fetch: Fetch,
    extra?: ExtraFetchParams & { keepalive?: boolean }
  ): FetcherFunction =>
  async (params) => {
    let cleanup: (() => void) | undefined;
    try {
      const { url, method } = params;
      // fetch has no `timeout` option, so the timeout becomes part of the signal
      const { timeout, signal, ...requestParams } = params.requestParams ?? {};
      const body = method === 'POST' ? JSON.stringify(params.data) : null;
      // Only JSON response for POST requests
      const POSTheaders =
        method === 'POST' && body
          ? {
              'Content-Type': 'application/json',
            }
          : undefined;

      // adding apiKey to headers if it's provided
      const apiHeaders = extra?.apiKey
        ? { 'X-API-KEY': extra.apiKey }
        : undefined;

      // all headers combined
      const headers =
        POSTheaders ||
        apiHeaders ||
        params.headers ||
        requestParams.headers ||
        extra?.headers
          ? {
              ...extra?.headers,
              ...apiHeaders,
              ...POSTheaders,
              ...params.headers,
              ...requestParams.headers,
            }
          : undefined;

      const timed = signalWithTimeout(signal, timeout);
      cleanup = timed.cleanup;

      const response = await fetch(url, {
        method,
        body,
        keepalive: extra?.keepalive,
        ...requestParams,
        signal: timed.signal,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new FetcherError({
          code: String(response.status),
          response: {
            data,
            status: response.status,
            statusText: response.statusText,
            headers: Object.fromEntries(response.headers.entries()),
            config: { url, method },
          },
          message: response.statusText,
          isAxiosError: false,
        });
      }

      return data;
    } catch (error: any) {
      if (error instanceof FetcherError) throw error;
      throw new FetcherError(error);
    } finally {
      cleanup?.();
    }
  };

type TimedSignal = { signal?: AbortSignal; cleanup: () => void };

const noop = () => {};

// a timeout of 0 means none, as in axios.
// Not AbortSignal.any/timeout: their state outlives the request until the timer fires.
function signalWithTimeout(
  signal: AbortSignal | undefined,
  timeout: number | undefined
): TimedSignal {
  if (timeout === undefined || timeout <= 0) return { signal, cleanup: noop };

  const controller = new AbortController();
  if (signal?.aborted) {
    controller.abort(signal.reason);
    return { signal: controller.signal, cleanup: noop };
  }

  const timer = setTimeout(() => controller.abort(timeoutError()), timeout);
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onAbort, { once: true });

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

// not a DOMException: React Native, for example, has no global DOMException
function timeoutError(): Error {
  const error = new Error('signal timed out');
  error.name = 'TimeoutError';
  return error;
}
