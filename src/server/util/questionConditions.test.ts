import { describe, expect, it } from 'vitest'

import { getVisibleQuestionIds } from '../../common/questionConditions'
import { validateConditions } from './questionConditions'

const choice = (id: number, type = 'SINGLE_CHOICE') => ({
  id,
  type,
  data: { options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
})

const followUp = (id: number, questionId: number, optionIds = ['a']) => ({
  id,
  type: 'OPEN',
  data: {},
  condition: { questionId, optionIds },
})

describe('validateConditions', () => {
  it('accepts follow-ups right after their parent', () => {
    expect(() =>
      validateConditions([
        choice(1),
        followUp(2, 1),
        followUp(3, 1, ['b', 'c']),
        choice(4, 'MULTIPLE_CHOICE'),
        followUp(5, 4),
      ])
    ).not.toThrow()
  })

  it('rejects a follow-up before its parent or after another question', () => {
    expect(() => validateConditions([followUp(2, 1), choice(1)])).toThrow('right after')
    expect(() => validateConditions([choice(1), choice(3), followUp(2, 1)])).toThrow('right after')
  })

  it('rejects a follow-up of a follow-up', () => {
    expect(() =>
      validateConditions([
        choice(1),
        { ...followUp(2, 1), type: 'SINGLE_CHOICE', data: choice(2).data },
        followUp(3, 2),
      ])
    ).toThrow('right after')
  })

  it('accepts Likert values of a Likert parent', () => {
    expect(() => validateConditions([{ id: 1, type: 'LIKERT', data: {} }, followUp(2, 1, ['1', '0'])])).not.toThrow()
    expect(() => validateConditions([{ id: 1, type: 'LIKERT', data: {} }, followUp(2, 1, ['6'])])).toThrow('options')
  })

  it('rejects a parent that is not a choice or Likert question', () => {
    expect(() => validateConditions([{ id: 1, type: 'OPEN', data: {} }, followUp(2, 1)])).toThrow('Only choice')
  })

  it('rejects the grouping question as a follow-up', () => {
    expect(() => validateConditions([choice(1), { ...followUp(2, 1), secondaryType: 'GROUPING' }])).toThrow('grouping')
  })

  it('rejects options the parent does not have', () => {
    expect(() => validateConditions([choice(1), followUp(2, 1, ['x'])])).toThrow('options')
    expect(() => validateConditions([choice(1), followUp(2, 1, [])])).toThrow('options')
  })
})

describe('getVisibleQuestionIds', () => {
  const questions = [
    { id: 1 },
    { id: 2, condition: { questionId: 1, optionIds: ['a'] } },
    { id: 3, condition: { questionId: 1, optionIds: ['b', 'c'] } },
    { id: 4 },
  ]

  it('shows the follow-ups of the chosen option', () => {
    expect([...getVisibleQuestionIds(questions, id => (id === 1 ? 'a' : undefined))]).toEqual([1, 2, 4])
  })

  it('shows follow-ups of any chosen option of a multiple choice question', () => {
    expect([...getVisibleQuestionIds(questions, id => (id === 1 ? ['a', 'c'] : undefined))]).toEqual([1, 2, 3, 4])
  })

  it('hides follow-ups without an answer', () => {
    expect([...getVisibleQuestionIds(questions, () => undefined)]).toEqual([1, 4])
  })

  it('hides follow-ups of a hidden parent', () => {
    const nested = [
      { id: 1, condition: { questionId: 9, optionIds: ['a'] } },
      { id: 2, condition: { questionId: 1, optionIds: ['a'] } },
    ]
    expect([...getVisibleQuestionIds(nested, () => 'a')]).toEqual([])
  })
})
