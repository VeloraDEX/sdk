import http from 'node:http';
import type { AddressInfo } from 'node:net';
import axios from 'axios';
import {
  constructAxiosFetcher,
  constructFetchFetcher,
  FetcherError,
  isFetcherError,
} from '../src';
import type { FetcherFunction } from '../src';
import type { RequestParameters } from '../src/types';

// the API always answers with JSON, errors included
const routes: Record<string, { status: number; body: unknown }> = {
  '/json': { status: 200, body: { a: 1 } },
  '/json-4xx': {
    status: 400,
    body: { error: 'ESTIMATED_LOSS_GREATER_THAN_MAX_IMPACT' },
  },
  '/json-4xx-error-type': {
    status: 400,
    body: { errorType: 'UnsupportedToken', description: 'not supported' },
  },
  '/json-5xx': { status: 500, body: { error: 'Internal error' } },
};

let server: http.Server;
let baseURL: string;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (req.url === '/slow') {
      // never answers in time; destroyed when the client aborts
      setTimeout(() => res.end('{}'), 5000).unref();
      return;
    }
    const route = routes[req.url ?? ''];
    if (!route) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(route.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(route.body));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const fetchFetcher = constructFetchFetcher(fetch);
const axiosFetcher = constructAxiosFetcher(axios);

const get = (
  fetcher: FetcherFunction,
  path: string,
  requestParams?: RequestParameters
) =>
  fetcher<unknown>({ url: `${baseURL}${path}`, method: 'GET', requestParams });

async function outcome(
  fetcher: FetcherFunction,
  path: string,
  requestParams?: RequestParameters
) {
  try {
    return { data: await get(fetcher, path, requestParams) };
  } catch (error) {
    if (!isFetcherError(error)) throw error;
    return {
      error: {
        message: error.message,
        status: error.status,
        data: error.response?.data,
        hasResponse: !!error.response,
      },
    };
  }
}

describe('constructFetchFetcher', () => {
  describe.each(Object.keys(routes))(
    'matches the axios fetcher for %s',
    (path) => {
      test('same data or error', async () => {
        const fromFetch = await outcome(fetchFetcher, path);
        const fromAxios = await outcome(axiosFetcher, path);
        expect(fromFetch).toEqual(fromAxios);
      });
    }
  );

  test('returns parsed JSON', async () => {
    await expect(get(fetchFetcher, '/json')).resolves.toEqual({ a: 1 });
  });

  test('takes the message of a JSON error body', async () => {
    const { error } = await outcome(fetchFetcher, '/json-4xx');
    expect(error).toEqual({
      message: 'ESTIMATED_LOSS_GREATER_THAN_MAX_IMPACT',
      status: 400,
      data: { error: 'ESTIMATED_LOSS_GREATER_THAN_MAX_IMPACT' },
      hasResponse: true,
    });
  });

  test('rejects without a response on a network error', async () => {
    const failingFetch = jest
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const { error } = await outcome(
      constructFetchFetcher(failingFetch),
      '/json'
    );
    expect(error).toMatchObject({
      message: 'Failed to fetch',
      hasResponse: false,
    });
  });

  test('aborts after `timeout` ms instead of passing it to fetch', async () => {
    const spiedFetch = jest.fn(fetch);
    const started = Date.now();
    const { error } = await outcome(
      constructFetchFetcher(spiedFetch),
      '/slow',
      {
        timeout: 50,
      }
    );

    expect(Date.now() - started).toBeLessThan(2000);
    expect(error).toMatchObject({ hasResponse: false });
    const init = spiedFetch.mock.calls[0]?.[1];
    expect(init).not.toHaveProperty('timeout');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  test('still aborts on the caller signal when a timeout is set', async () => {
    const controller = new AbortController();
    const pending = outcome(fetchFetcher, '/slow', {
      signal: controller.signal,
      timeout: 10_000,
    });
    controller.abort();
    const { error } = await pending;
    expect(error).toMatchObject({ hasResponse: false });
  });

  test('times out where there is no global DOMException', async () => {
    const original = globalThis.DOMException;
    // @ts-expect-error simulating runtimes such as React Native
    delete globalThis.DOMException;
    try {
      const { error } = await outcome(fetchFetcher, '/slow', { timeout: 50 });
      expect(error).toMatchObject({
        message: 'signal timed out',
        hasResponse: false,
      });
    } finally {
      globalThis.DOMException = original;
    }
  });

  test('releases the timer and caller-signal listener once the request ends', async () => {
    const { signal } = new AbortController();
    const addListener = jest.spyOn(signal, 'addEventListener');
    const removeListener = jest.spyOn(signal, 'removeEventListener');
    const clearTimer = jest.spyOn(global, 'clearTimeout');
    try {
      await get(fetchFetcher, '/json', { signal, timeout: 10_000 });

      const onAbort = addListener.mock.calls[0]?.[1];
      expect(onAbort).toBeDefined();
      expect(removeListener).toHaveBeenCalledWith('abort', onAbort);
      expect(clearTimer).toHaveBeenCalled();
    } finally {
      clearTimer.mockRestore();
    }
  });

  test('types `timeout` as milliseconds', () => {
    const valid: RequestParameters = { timeout: 5000 };
    // @ts-expect-error timeout is a number of ms
    const invalid: RequestParameters = { timeout: '5s' };
    expect([valid, invalid]).toHaveLength(2);
  });

  test('passes the caller signal through unchanged without a timeout', async () => {
    const spiedFetch = jest.fn(fetch);
    const { signal } = new AbortController();
    await get(constructFetchFetcher(spiedFetch), '/json', { signal });
    expect(spiedFetch.mock.calls[0]?.[1]?.signal).toBe(signal);
  });
});

describe('FetcherError', () => {
  test('is exported at runtime, so custom fetchers can throw it', () => {
    const error = new FetcherError({
      message: 'oops',
      isAxiosError: false,
    });
    expect(error).toBeInstanceOf(Error);
    expect(isFetcherError(error)).toBe(true);
  });
});
