import { expect, test } from 'vitest';
import router from './router';

test('the title follows from one move or ability to the next', async () => {
  await router.push('/moves/2');
  expect(document.title).toBe('Karate Chop · Pokédex');
  await router.push('/moves/1');
  expect(document.title).toBe('Pound · Pokédex');
  await router.push('/abilities/26');
  await router.push('/abilities/1');
  expect(document.title).toBe('Stench · Pokédex');
});

test('an unknown id shows the 404 page, also when coming from a known one', async () => {
  await router.push('/pokemon/25');
  expect(document.title).toBe('Pikachu #0025 · Pokédex');
  await router.push('/pokemon/99999');
  expect(router.currentRoute.value.name).toBe('not-found');
  await router.push('/moves/1');
  await router.push('/moves/99999');
  expect(router.currentRoute.value.name).toBe('not-found');
});
