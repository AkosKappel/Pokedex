import { describe, expect, it } from 'vitest';
import { RouterView } from 'vue-router';
import { flushPromises, mount } from '@vue/test-utils';
import { h } from 'vue';
import router from '@/router';

const open = async (url: string) => {
  const errors: unknown[] = [];
  await router.push(url);
  mount(
    { render: () => h(RouterView) },
    { global: { plugins: [router], config: { errorHandler: e => errors.push(e) } } },
  );
  await flushPromises();
  return errors;
};

describe('useListQuery', () => {
  // The page count depends on results the views declare after calling useListQuery.
  it('opens list pages directly on a later page', async () => {
    expect(await open('/moves?page=2')).toEqual([]);
    expect(router.currentRoute.value.query.page).toBe('2');
    expect(await open('/pokemon?page=2')).toEqual([]);
  });

  it('replaces an out-of-range page with the last one', async () => {
    expect(await open('/pokemon?page=999')).toEqual([]);
    expect(router.currentRoute.value.query.page).toMatch(/^[1-9]\d?$/);
  });
});
