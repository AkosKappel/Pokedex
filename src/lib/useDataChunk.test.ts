import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { useDataChunk } from './useDataChunk';

const mountWith = (load: () => Promise<string>) =>
  mount(
    defineComponent(() => {
      const { data, failed } = useDataChunk(load);
      return () => h('p', failed.value ? 'failed' : (data.value ?? 'loading'));
    }),
  );

describe('useDataChunk', () => {
  it('shows the data once it loads', async () => {
    const wrapper = mountWith(() => Promise.resolve('moves'));
    expect(wrapper.text()).toBe('loading');
    await flushPromises();
    expect(wrapper.text()).toBe('moves');
  });

  it('reports a chunk that fails to load', async () => {
    const wrapper = mountWith(() => Promise.reject(new Error('Failed to fetch dynamically imported module')));
    await flushPromises();
    expect(wrapper.text()).toBe('failed');
  });
});
