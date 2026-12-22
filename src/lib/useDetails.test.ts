import { flushPromises } from '@vue/test-utils';
import { effectScope, ref } from 'vue';
import { expect, it, vi } from 'vitest';
import { useDetails } from './useDetails';

const setup = (fetchDetails: (id: number) => Promise<string>) => {
  const id = ref(1);
  return { id, ...effectScope().run(() => useDetails(() => id.value, fetchDetails))! };
};

it('ignores a slow answer for an entry that was left', async () => {
  const answers: ((text: string) => void)[] = [];
  const { id, details } = setup(() => new Promise(resolve => answers.push(resolve)));
  id.value = 2;
  await flushPromises();
  answers[1]('second');
  answers[0]('first');
  await flushPromises();
  expect(details.value).toBe('second');
});

it('reports a failure until a retry works', async () => {
  const fetchDetails = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('text');
  const { details, error, load } = setup(fetchDetails);
  await flushPromises();
  expect(error.value).toBe(true);
  await load();
  expect(error.value).toBe(false);
  expect(details.value).toBe('text');
});
