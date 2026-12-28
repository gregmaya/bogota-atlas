import { EtagMismatch } from 'pmtiles'
import { expect, test, vi } from 'vitest'
import { PatientSource } from '../src/etapas/archive.ts'

const answer = { data: new ArrayBuffer(4) }
const source = (getBytes: () => Promise<typeof answer>) => ({
  getKey: () => 'file',
  getBytes: vi.fn(getBytes),
  mustReload: false,
})

test('a wrong answer is asked for again, past the browser copy', async () => {
  let calls = 0
  const file = source(async () => {
    if (++calls < 3) throw new Error('Server returned the whole file')
    return answer
  })
  expect(await new PatientSource(file, 0).getBytes(0, 4)).toBe(answer)
  expect(file.mustReload).toBe(true)
})

test('it gives up after three tries', async () => {
  const file = source(() => Promise.reject(new TypeError('Failed to fetch')))
  await expect(new PatientSource(file, 0).getBytes(0, 4)).rejects.toThrow('Failed to fetch')
  expect(file.getBytes).toHaveBeenCalledTimes(3)
})

test('a changed file and a cancelled request are passed on at once', async () => {
  for (const error of [new EtagMismatch('changed'), new DOMException('gone', 'AbortError')]) {
    const file = source(() => Promise.reject(error))
    await expect(new PatientSource(file, 0).getBytes(0, 4)).rejects.toBe(error)
    expect(file.getBytes).toHaveBeenCalledTimes(1)
  }
})
