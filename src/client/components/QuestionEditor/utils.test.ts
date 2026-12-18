import { describe, expect, it } from 'vitest'

import {
  getFollowUpGroups,
  getFollowUpIndexes,
  moveBlock,
  questionCanMoveDown,
  questionCanMoveUp,
  sortFollowUps,
} from './utils'

const q = (id: number, parentId?: number) => ({
  id,
  editable: true,
  ...(parentId && { condition: { questionId: parentId, optionIds: ['a'] } }),
})

// 1 has follow-ups 2 and 3, 4 has none, 5 has follow-up 6
const questions = [q(1), q(2, 1), q(3, 1), q(4), q(5), q(6, 5)]
const ids = (list: { id: number }[]) => list.map(item => item.id)

describe('getFollowUpIndexes', () => {
  it('finds the follow-ups right after the parent', () => {
    expect(getFollowUpIndexes(questions, 0)).toEqual([1, 2])
    expect(getFollowUpIndexes(questions, 3)).toEqual([])
  })

  it('finds none for a missing parent', () => {
    expect(getFollowUpIndexes(questions, -1)).toEqual([])
  })
})

describe('moveBlock', () => {
  it('moves a question with its follow-ups', () => {
    expect(ids(moveBlock(questions, 0, 1))).toEqual([4, 1, 2, 3, 5, 6])
    expect(ids(moveBlock(questions, 3, -1))).toEqual([4, 1, 2, 3, 5, 6])
  })

  it('moves past a question with follow-ups', () => {
    expect(ids(moveBlock(questions, 3, 1))).toEqual([1, 2, 3, 5, 6, 4])
    expect(ids(moveBlock(questions, 4, -1))).toEqual([1, 2, 3, 5, 6, 4])
  })
})

describe('questionCanMove', () => {
  it('lets the first and last blocks move only inwards', () => {
    expect(questionCanMoveUp(questions, 0)).toBe(false)
    expect(questionCanMoveDown(questions, 0)).toBe(true)
    expect(questionCanMoveUp(questions, 4)).toBe(true)
    expect(questionCanMoveDown(questions, 4)).toBe(false)
  })
})

describe('sortFollowUps', () => {
  const parent = {
    id: 1,
    editable: true,
    type: 'SINGLE_CHOICE',
    data: { options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  }
  const f = (id: number, optionIds: string[]) => ({ id, editable: true, condition: { questionId: 1, optionIds } })

  it('groups follow-ups by condition in the order of the parent options', () => {
    const sorted = sortFollowUps([parent, f(2, ['c']), f(3, ['b', 'a']), f(4, ['c']), f(5, ['a', 'b']), q(6)], 0)

    expect(ids(sorted)).toEqual([1, 3, 5, 2, 4, 6])
    expect(getFollowUpGroups(sorted, 0)).toEqual([
      [1, 2],
      [3, 4],
    ])
  })

  it('keeps groups whose first options tie in their order', () => {
    expect(ids(sortFollowUps([parent, f(2, ['a', 'c']), f(3, ['a'])], 0))).toEqual([1, 2, 3])
  })
})
