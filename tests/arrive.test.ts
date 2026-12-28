import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { type Arrived, arrive } from '../src/etapas/arrive.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const after = (ms: number, fails = false) =>
  new Promise<void>((resolve, reject) =>
    setTimeout(() => (fails ? reject(new Error('no answer')) : resolve()), ms),
  )

function run(times: Record<string, number>, first: string[], options = {}) {
  const seen: Arrived<string>[] = []
  const failed: string[] = []
  const all = arrive(Object.keys(times), {
    read: (l) => after(Math.abs(times[l]!), times[l]! < 0).then(() => l),
    first: (l) => first.includes(l),
    onFail: (l) => failed.push(l),
    onArrive: (a) => seen.push(a),
    ...options,
  })
  return { all, seen, failed }
}

test('the layer on show does not wait for a slow file', async () => {
  const { all, seen } = run({ slow: 30000, a: 50, shown: 100, b: 200 }, ['shown'])
  await vi.advanceTimersByTimeAsync(100)
  expect(seen).toEqual([{ layers: ['a', 'shown'], place: false, complete: false }])
  await vi.advanceTimersByTimeAsync(2900)
  expect(seen[1]).toEqual({ layers: ['a', 'shown', 'b'], place: true, complete: false })
  await vi.advanceTimersByTimeAsync(26999)
  expect(seen).toHaveLength(2)
  await vi.advanceTimersByTimeAsync(1)
  await all
  expect(seen[2]).toEqual({ layers: ['slow', 'a', 'shown', 'b'], place: true, complete: true })
})

test('a place waits for the layer that decides the street', async () => {
  const { seen } = run({ streets: 7000, shown: 100, slow: 9500 }, ['shown'], { anchor: 'streets' })
  await vi.advanceTimersByTimeAsync(3000)
  expect(seen.map((a) => a.place)).toEqual([false])
  await vi.advanceTimersByTimeAsync(6000)
  expect(seen.at(-1)).toMatchObject({ place: true, complete: false })
})

test('a file that fails is left out, also when it is the one on show', async () => {
  const { all, seen, failed } = run({ shown: -100, a: 200 }, ['shown'])
  await vi.advanceTimersByTimeAsync(200)
  await all
  expect(failed).toEqual(['shown'])
  expect(seen.at(-1)).toEqual({ layers: ['a'], place: true, complete: true })
})
