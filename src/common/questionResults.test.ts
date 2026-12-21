import { describe, expect, it } from 'vitest'

import { getMeanOption } from './questionResults'

const option = (id: string) => ({ id, label: { fi: id, sv: id, en: id } })

const question = { data: { label: { fi: '', sv: '', en: '' }, options: ['a', 'b', 'c', 'd', 'e'].map(option) } }

describe('getMeanOption', () => {
  it('picks the option the mean rounds to', () => {
    expect(getMeanOption(1, question)?.id).toBe('a')
    expect(getMeanOption(2.49, question)?.id).toBe('b')
    expect(getMeanOption(2.5, question)?.id).toBe('c')
    expect(getMeanOption(5, question)?.id).toBe('e')
  })

  it('keeps the index within the options', () => {
    expect(getMeanOption(0, question)?.id).toBe('a')
    expect(getMeanOption(7, question)?.id).toBe('e')
  })

  it('returns null without options', () => {
    expect(getMeanOption(3, { data: { content: { fi: '', sv: '', en: '' } } })).toBeNull()
    expect(getMeanOption(3, { data: { label: { fi: '', sv: '', en: '' }, options: [] } })).toBeNull()
    expect(getMeanOption(3, null)).toBeNull()
  })
})
