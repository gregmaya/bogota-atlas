import { describe, expect, it } from 'vitest'
import parts from '../src/content/parts.json'
import type { Entry } from '../src/panels/entries.ts'
import { type Dataset, datasetsOf, insightsOf, itemsOf, jumpOf } from '../src/panels/parts.ts'
import { compose, issueUrl } from '../src/panels/suggest.ts'
import { address, mailUrl } from '../src/panels/contact.ts'
import { opacityFromSearch, pageFromSearch } from '../src/state/url.ts'
import { streetViewUrl } from '../src/street/streetView.ts'

const entry = (id: string, group: string, level: string): Entry =>
  ({
    id,
    group,
    title: { es: id, en: id },
    members: [{ key: id, layer: { level, group } }],
    variants: [],
  }) as unknown as Entry

const text = { es: 'a', en: 'a' }
const content = [{ id: 'd', group: 'usos', title: text, raw: ['p/blocks'], streets: ['p/st'] }]

describe('datasets', () => {
  const blocks = entry('p/blocks', 'usos', 'manzana')
  const streets = entry('p/st', 'usos', 'segmento')
  const other = entry('p/new', 'usos', 'segmento')

  it('pairs the original with its streets, and keeps a layer nobody placed', () => {
    const found = datasetsOf([blocks, streets, other], content)
    expect(found.map((d) => d.id)).toEqual(['d', 'p/new'])
    expect(jumpOf(found[0])).toEqual({ raw: 'p/blocks', streets: 'p/st' })
    expect(jumpOf(found[1])).toBeNull()
  })

  it('leaves out a dataset with no layer in this build', () => {
    expect(datasetsOf([other], content).map((d) => d.id)).toEqual(['p/new'])
  })

  it('puts insights in the order of the content, new ones last', () => {
    const made = ['p/z', 'p/b', 'p/a'].map((id) => entry(id, 'analisis', 'segmento'))
    const order = [
      { id: 'p/a', uses: ['d'], how: text },
      { id: 'p/b', uses: [], how: text },
    ]
    const found = insightsOf(made, [{ id: 'd' } as Dataset], order)
    expect(found.map((i) => i.entry.id)).toEqual(['p/a', 'p/b', 'p/z'])
    expect(found[0].uses).toHaveLength(1)
  })

  it('names only datasets that exist, and says how each one gets to the streets or why not', () => {
    const ids = parts.datasets.map((d) => d.id)
    for (const { uses } of parts.insights) for (const id of uses) expect(ids).toContain(id)
    for (const d of parts.datasets) expect('jump' in d || 'only' in d || 'hidden' in d).toBe(true)
    expect(itemsOf(datasetsOf([entry('p/x', 'usos', 'manzana')])[0])).toHaveLength(1)
  })
})

describe('suggestions', () => {
  const said = {
    kind: 'idea' as const,
    text: 'Más árboles & sombra',
    view: 'https://x.org/?a=1&b=2',
    words: String,
  }

  it('fills in the issue and the mail alike', () => {
    const { title, body } = compose(said)
    const issue = new URL(issueUrl(said)).searchParams
    expect(issue.get('title')).toBe(title)
    expect(issue.get('body')).toBe(body)
    const mail = new URL(mailUrl(title, body))
    expect(mail.protocol).toBe('mailto:')
    expect(mail.pathname).toBe(address())
    expect(mail.searchParams.get('body')).toBe(body)
    expect(mailUrl(title, body)).not.toContain('+')
  })
})

describe('address', () => {
  it('opens at home, at a part, or on the map for older links', () => {
    expect(pageFromSearch('')).toBe('home')
    expect(pageFromSearch('?lang=en')).toBe('home')
    expect(pageFromSearch('?part=insights')).toBe('insights')
    expect(pageFromSearch('?layers=a/b')).toBe('map')
  })

  it('takes an opacity it can show, and nothing else', () => {
    expect(opacityFromSearch('?opacity=40')).toBe(0.4)
    expect(opacityFromSearch('?opacity=100')).toBeNull()
    expect(opacityFromSearch('')).toBeNull()
  })

  it('links Street View with latitude first', () => {
    expect(streetViewUrl([-74.06, 4.67])).toContain('viewpoint=4.670000,-74.060000')
  })
})
