import { expect, test, vi } from 'vitest'
import { refreshIfReplaced } from '../src/state/freshness.ts'

function page(published: () => Promise<string>) {
  const kept = new Map<string, string>()
  const memory = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  }
  return { build: 'a', published, reload: vi.fn(), memory }
}

test('a tab from an earlier build loads again, once for each new build', async () => {
  let now = 'b'
  const tab = page(async () => now)
  await refreshIfReplaced(tab)
  await refreshIfReplaced(tab)
  expect(tab.reload).toHaveBeenCalledTimes(1)
  now = 'c'
  await refreshIfReplaced(tab)
  expect(tab.reload).toHaveBeenCalledTimes(2)
})

test('the current build, and a site out of reach, leave the tab alone', async () => {
  const current = page(async () => 'a')
  const offline = page(() => Promise.reject(new Error('offline')))
  await refreshIfReplaced(current)
  await refreshIfReplaced(offline)
  expect(current.reload).not.toHaveBeenCalled()
  expect(offline.reload).not.toHaveBeenCalled()
})
