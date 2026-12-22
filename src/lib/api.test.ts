import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
const json = (body: unknown) => new Response(JSON.stringify(body));

// A fresh module per test, because responses are kept for the lifetime of the page.
const loadApi = () => {
  vi.resetModules();
  return import('./api');
};

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('saved copy', () => {
  it('is not requested while PokéAPI answers', async () => {
    fetchMock.mockResolvedValueOnce(json({ id: 25 }));
    const { getPokemon } = await loadApi();
    await expect(getPokemon(25)).resolves.toEqual({ id: 25 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a network error', () => Promise.reject(new TypeError('offline'))],
    ['an HTTP error', () => Promise.resolve(new Response('', { status: 522 }))],
    ['a page instead of JSON', () => Promise.resolve(new Response('<html></html>'))],
  ])('replaces %s', async (_, answer) => {
    fetchMock.mockImplementationOnce(answer).mockResolvedValueOnce(json({ id: 10 }));
    const { getEvolutionChain } = await loadApi();
    await expect(getEvolutionChain('https://pokeapi.co/api/v2/evolution-chain/10/')).resolves.toEqual({ id: 10 });
    expect(fetchMock).toHaveBeenLastCalledWith('/saved/evolution-chain/10.json', undefined);
  });

  it('keeps the original error when there is no copy, and the next call tries again', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(new Response('', { status: 404 }));
    const { getMove } = await loadApi();
    await expect(getMove(85)).rejects.toThrow('offline');
    fetchMock.mockResolvedValueOnce(json({ id: 85 }));
    await expect(getMove(85)).resolves.toEqual({ id: 85 });
  });
});
