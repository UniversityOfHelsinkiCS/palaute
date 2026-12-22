import { describe, expect, it, vi } from 'vitest'

import type { SummaryData } from '../../models/summary'

vi.mock('../../models', () => ({}))

const { sumSummaryDatas, orderByValidityInPeriod, orderByTeachingInPeriod, isTaughtInPeriod } = await import('./utils')

const summaryData = (data: Partial<SummaryData>): SummaryData => ({
  result: {},
  studentCount: 0,
  hiddenCount: 0,
  feedbackCount: 0,
  feedbackResponsePercentage: 0,
  ...data,
})

describe('sumSummaryDatas', () => {
  it('weights the feedback response percentage by the number of feedback targets', () => {
    // e.g. the open university part and the rest of an organisation
    const openUniversity = summaryData({ feedbackResponsePercentage: 1, feedbackTargetCount: 10 })
    const rest = summaryData({ feedbackResponsePercentage: 0.5, feedbackTargetCount: 1000 })

    const sum = sumSummaryDatas([openUniversity, rest])

    expect(sum.feedbackResponsePercentage).toBeCloseTo(510 / 1010)
    expect(sum.feedbackTargetCount).toBe(1010)
  })

  it('counts a summary without a feedback target count as one feedback target', () => {
    const feedbackTargets = [1, 0, 0, 1].map(feedbackResponsePercentage => summaryData({ feedbackResponsePercentage }))

    const sum = sumSummaryDatas(feedbackTargets)

    expect(sum.feedbackResponsePercentage).toBe(0.5)
    expect(sum.feedbackTargetCount).toBe(4)
  })

  it('gives the same percentage whether built from feedback targets directly or in two steps', () => {
    const feedbackTargets = [1, 1, 1, 0, 0].map(feedbackResponsePercentage =>
      summaryData({ feedbackResponsePercentage })
    )

    const direct = sumSummaryDatas(feedbackTargets)
    const inTwoSteps = sumSummaryDatas([
      sumSummaryDatas(feedbackTargets.slice(0, 1)),
      sumSummaryDatas(feedbackTargets.slice(1)),
    ])

    expect(inTwoSteps.feedbackResponsePercentage).toBeCloseTo(direct.feedbackResponsePercentage)
  })

  it('gives zero instead of NaN when there is nothing to sum', () => {
    expect(sumSummaryDatas([]).feedbackResponsePercentage).toBe(0)
  })
})

describe('orderByValidityInPeriod', () => {
  const now = new Date('2026-06-01')

  // Validity periods come from a JSON column, so the dates are strings at runtime
  const courseUnit = (courseCode: string, startDate?: string, endDate?: string, id = courseCode) => ({
    id,
    courseCode,
    validityPeriod: { startDate, endDate } as any,
  })

  const getCodes = (courseUnits: ReturnType<typeof courseUnit>[], period?: { startDate: string; endDate: string }) =>
    orderByValidityInPeriod(courseUnits, period, now).map(cu => cu.courseCode)

  it('puts the valid course unit before an expired one that is alphabetically first', () => {
    expect(getCodes([courseUnit('ABC-101', '2018-08-01', '2023-08-01'), courseUnit('TKT-101', '2023-08-01')])).toEqual([
      'TKT-101',
      'ABC-101',
    ])
  })

  it('puts a course unit whose validity has not started last', () => {
    expect(
      getCodes([
        courseUnit('FUTURE', '2027-08-01'),
        courseUnit('EXPIRED', '2018-08-01', '2023-08-01'),
        courseUnit('VALID', '2023-08-01', '2027-08-01'),
      ])
    ).toEqual(['VALID', 'EXPIRED', 'FUTURE'])
  })

  it('puts the latest start date first among equally valid course units', () => {
    expect(getCodes([courseUnit('A', '2020-08-01'), courseUnit('B', '2024-08-01')])).toEqual(['B', 'A'])
  })

  it('does not depend on input order when the validity periods are the same', () => {
    const a = courseUnit('A', '2020-08-01', undefined, '1')
    const a2 = courseUnit('A', '2020-08-01', undefined, '2')
    const b = courseUnit('B', '2020-08-01', undefined, '0')

    expect(orderByValidityInPeriod([b, a2, a], undefined, now)).toEqual([a, a2, b])
    expect(orderByValidityInPeriod([a, b, a2], undefined, now)).toEqual([a, a2, b])
  })

  it('handles a missing validity period', () => {
    const missing = { id: '1', courseCode: 'A', validityPeriod: null as any }

    expect(orderByValidityInPeriod([missing, courseUnit('B', '2020-08-01')], undefined, now)[0].courseCode).toBe('B')
  })

  describe('with a period', () => {
    const oldCode = courseUnit('ABC-101', '2018-08-01', '2023-08-01')
    const newCode = courseUnit('TKT-101', '2023-08-01')

    it('uses the course unit that was valid in the period', () => {
      const before = { startDate: '2021-08-01', endDate: '2022-07-31' }
      const after = { startDate: '2023-08-01', endDate: '2024-07-31' }

      expect(getCodes([newCode, oldCode], before)[0]).toBe('ABC-101')
      expect(getCodes([oldCode, newCode], after)[0]).toBe('TKT-101')
    })

    it('uses the newer course unit if the code changed during the period', () => {
      expect(getCodes([oldCode, newCode], { startDate: '2023-01-01', endDate: '2023-12-31' })[0]).toBe('TKT-101')
    })

    it('does not use a course unit that becomes valid later in an ongoing period', () => {
      const current = courseUnit('CURRENT', '2020-08-01', '2026-07-01')
      const upcoming = courseUnit('UPCOMING', '2026-07-01')

      expect(getCodes([upcoming, current], { startDate: '2026-01-01', endDate: '2026-07-31' })[0]).toBe('CURRENT')
    })

    it('uses the earliest course unit if none was valid yet', () => {
      const period = { startDate: '2015-08-01', endDate: '2016-07-31' }

      expect(getCodes([newCode, oldCode], period)).toEqual(['ABC-101', 'TKT-101'])
    })
  })
})

describe('orderByTeachingInPeriod', () => {
  const now = new Date('2026-12-01')

  // Validity periods come from a JSON column, so the dates are strings at runtime
  const courseUnit = (id: string, courseCode: string, startDate: string, endDate?: string) => ({
    id,
    courseCode,
    validityPeriod: { startDate, endDate } as any,
  })

  // The course code changed in the spring. The spring realisations were taught under the old code.
  const oldCode = courseUnit('1', 'TKT100', '2018-08-01', '2026-03-01')
  const newCode = courseUnit('2', 'TKT200', '2026-03-01')
  const spring = { startDate: '2026-01-01', endDate: '2026-07-31' }

  const getCodes = (courseUnits: ReturnType<typeof courseUnit>[], taughtIds: string[]) =>
    orderByTeachingInPeriod(courseUnits, cu => taughtIds.includes(cu.id), spring, now).map(cu => cu.courseCode)

  it('uses the course unit taught in the period over the one valid at its end', () => {
    expect(getCodes([newCode, oldCode], ['1'])).toEqual(['TKT100', 'TKT200'])
  })

  it('uses the validity order among the taught course units', () => {
    expect(getCodes([oldCode, newCode], ['1', '2'])).toEqual(['TKT200', 'TKT100'])
  })

  it('uses the validity order when none was taught in the period', () => {
    expect(getCodes([oldCode, newCode], [])).toEqual(['TKT200', 'TKT100'])
  })
})

describe('isTaughtInPeriod', () => {
  it('is true only when the course unit has summaries of its own', () => {
    expect(isTaughtInPeriod({ summaries: [{}] })).toBe(true)
    expect(isTaughtInPeriod({ summaries: [] })).toBe(false)
    expect(isTaughtInPeriod({})).toBe(false)
  })
})
