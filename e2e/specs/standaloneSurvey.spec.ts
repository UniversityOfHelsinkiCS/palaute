import type { APIRequestContext, Page } from '@playwright/test'

import { addDays, subDays } from 'date-fns'

import { admin, getFullName, student, studentHenri, teacher, type TestUser } from '../fixtures/headers'
import { toHeaders } from '../support/api'
import { addSurveyQuestions, byDataCy, contains, expect, test, textField } from '../support/test'

const api = (request: APIRequestContext) => {
  const send = async (method: string, url: string, user: TestUser, data?: unknown) => {
    const response = await request.fetch(`/api/standalone-surveys${url}`, { method, headers: toHeaders(user), data })
    const body = response.headers()['content-type']?.includes('application/json') ? await response.json() : undefined
    return { status: response.status(), body }
  }

  return {
    create: async (overrides: Record<string, unknown> = {}) =>
      (
        await send('POST', '', admin, {
          name: { fi: 'Henkilöstökysely', en: 'Staff survey', sv: 'Personalenkät' },
          opensAt: subDays(new Date(), 1),
          closesAt: addDays(new Date(), 7),
          responsibleUserIds: [teacher.hyPersonSisuId],
          ...overrides,
        })
      ).body.id as number,
    get: (id: number, user: TestUser = admin) => send('GET', `/${id}`, user),
    update: (id: number, data: unknown, user: TestUser = admin) => send('PUT', `/${id}`, user, data),
    setQuestions: async (id: number, questions: Record<string, unknown>[], user: TestUser = admin) =>
      send('PUT', `/${id}/questions`, user, {
        questions: questions.map((q, index) => (q.id ? q : { clientId: `new-${index}`, ...q })),
        questionsVersion: (await send('GET', `/${id}`, admin)).body.questionsVersion,
      }),
    putQuestions: (id: number, data: unknown, user: TestUser = admin) => send('PUT', `/${id}/questions`, user, data),
    setPublicity: (id: number, questionId: number, isPublic: boolean, user: TestUser = admin) =>
      send('PUT', `/${id}/question-publicity`, user, { questionId, isPublic }),
    answer: (token: string, data: unknown[], user: TestUser) =>
      send('PUT', `/answer/${token}/response`, user, { data }),
    deleteAnswer: (token: string, user: TestUser) => send('DELETE', `/answer/${token}/response`, user),
    results: (token: string, user: TestUser) => send('GET', `/answer/${token}/results`, user),
    managedResults: (id: number, user: TestUser = admin, groupId?: string) =>
      send('GET', `/${id}/results${groupId ? `?groupId=${groupId}` : ''}`, user),
    hideAnswer: (id: number, questionId: number, content: string, user: TestUser = teacher) =>
      send('PUT', `/${id}/hide-answer`, user, { questionId, feedbackContent: content, hidden: true }),
    copySources: (user: TestUser) => send('GET', '/copy-sources', user),
    copyQuestions: (id: number, sourceSurveyId: number, user: TestUser = teacher) =>
      send('POST', `/${id}/copy-questions`, user, { sourceSurveyId }),
  }
}

const likert = { type: 'LIKERT', required: true, data: { label: { en: 'I like my job' } }, public: true }
const open = { type: 'OPEN', required: false, data: { label: { en: 'Anything else?' } }, public: false }

const setupSurvey = async (request: APIRequestContext) => {
  const surveys = api(request)
  const id = await surveys.create()
  const { body } = await surveys.setQuestions(id, [likert, open])
  return { id, token: body.token as string, likertId: body.questions[0].id as number, openId: body.questions[1].id }
}

const answerOnPage = async (page: Page, token: string) => {
  await page.goto(`/survey/${token}/henkilostokysely`)
  await page.locator('input[value="4"]').first().click()
  await page.locator('textarea').first().fill('Remote days are great')
  await byDataCy(page, 'feedback-view-give-feedback').click()
}

test.describe('Standalone surveys', () => {
  test('admin creates a survey and adds questions', async ({ page, loginAs, api: testApi }) => {
    // The user search only finds employees, which Jami learns about on login
    await testApi.login(teacher)
    await loginAs(admin)
    await page.goto('/admin/standalone-surveys')
    await contains(page, 'Create survey', 'button').click()

    await textField(page, 'formik-locales-field-en-name').fill('Staff survey')
    await textField(page, 'formik-responsible-teacher-input-field').fill(getFullName(teacher))
    await contains(page, getFullName(teacher), '.MuiAutocomplete-popper [role="option"]').click()
    await page.locator('[role="dialog"] button[type="submit"]').click()

    await expect(page).toHaveURL(/\/standalone-surveys\/\d+\/edit/)
    await addSurveyQuestions(page)
    await expect(contains(page, 'Rate the importance of testing')).toBeVisible()
  })

  test('respondent answers, edits and removes their answer', async ({ page, loginAs, request }) => {
    const { token } = await setupSurvey(request)

    await loginAs(student)
    await answerOnPage(page, token)
    await expect(page).toHaveURL(new RegExp(`/survey/${token}/henkilostokysely/results`))
    await expect(contains(page, 'I like my job')).toBeVisible()
    await expect(contains(page, 'Anything else?')).not.toBeVisible()

    await page.goto(`/survey/${token}/old-name`)
    await expect(page).toHaveURL(new RegExp(`/survey/${token}/henkilostokysely$`))
    await expect(byDataCy(page, 'feedback-view-give-feedback')).toContainText('Save changes')
    await contains(page, 'Remove my answer', 'button').click()
    await expect(byDataCy(page, 'feedback-view-give-feedback')).not.toContainText('Save changes')
  })

  test('one answer per person and results only after answering while open', async ({ request }) => {
    const surveys = api(request)
    const { token, likertId } = await setupSurvey(request)

    expect((await surveys.results(token, student)).status).toBe(403)

    expect((await surveys.answer(token, [{ questionId: likertId, data: '5' }], student)).status).toBe(200)
    expect((await surveys.answer(token, [{ questionId: likertId, data: '2' }], student)).status).toBe(200)

    const { status, body } = await surveys.results(token, student)
    expect(status).toBe(200)
    expect(body.responseCount).toBe(1)
    expect(body.feedbacks[0].data).toEqual([{ questionId: likertId, data: '2' }])
    expect((await surveys.results(token, studentHenri)).status).toBe(403)
  })

  test('answering is refused outside the answering period', async ({ request }) => {
    const surveys = api(request)
    const { id, token, likertId } = await setupSurvey(request)
    const answer = [{ questionId: likertId, data: '3' }]

    await surveys.update(id, { opensAt: addDays(new Date(), 1), closesAt: addDays(new Date(), 2) })
    expect((await surveys.answer(token, answer, student)).status).toBe(403)

    await surveys.update(id, { opensAt: subDays(new Date(), 2), closesAt: subDays(new Date(), 1) })
    expect((await surveys.answer(token, answer, student)).status).toBe(403)
    expect((await surveys.results(token, studentHenri)).status).toBe(200)
  })

  test('only responsible persons and admins can manage a survey', async ({ page, loginAs, request }) => {
    const surveys = api(request)
    const { id, token, likertId } = await setupSurvey(request)
    await surveys.answer(token, [{ questionId: likertId, data: '4' }], student)

    expect((await surveys.get(id, studentHenri)).status).toBe(403)
    expect((await surveys.get(id, teacher)).status).toBe(200)
    expect((await surveys.update(id, { opensAt: addDays(new Date(), 1) }, teacher)).status).toBe(403)

    await loginAs(teacher)
    await page.goto('/courses')
    await page.locator(`a[href="/standalone-surveys/${id}"]`).click()
    await expect(page).toHaveURL(new RegExp(`/standalone-surveys/${id}`))
    await page.goto(`/standalone-surveys/${id}/results`)
    await expect(page.getByText('Respondents:').locator('..').getByText('1', { exact: true })).toBeVisible()
  })

  test('hidden answers stay hidden when the respondent edits their answer', async ({ request }) => {
    const surveys = api(request)
    const { id, token, likertId, openId } = await setupSurvey(request)

    await surveys.answer(
      token,
      [
        { questionId: likertId, data: '4' },
        { questionId: openId, data: 'My phone is 040 123' },
      ],
      student
    )
    expect((await surveys.hideAnswer(id, openId, 'My phone is 040 123')).status).toBe(200)
    await surveys.answer(
      token,
      [
        { questionId: likertId, data: '5' },
        { questionId: openId, data: 'My phone is 040 123' },
      ],
      student
    )

    const { body } = await surveys.managedResults(id)
    expect(body.feedbacks[0].data).toContainEqual({ questionId: openId, data: 'My phone is 040 123', hidden: true })
  })

  test('a response cannot answer the same question twice', async ({ request }) => {
    const surveys = api(request)
    const { token, likertId } = await setupSurvey(request)

    const answer = [
      { questionId: likertId, data: '5' },
      { questionId: likertId, data: '5' },
    ]
    expect((await surveys.answer(token, answer, student)).status).toBe(400)
  })

  test('a blank response is refused', async ({ request }) => {
    const surveys = api(request)
    const id = await surveys.create()
    const { body } = await surveys.setQuestions(id, [{ ...likert, required: false }, open])
    const [likertId, openId] = body.questions.map((q: { id: number }) => q.id)

    const answer = [
      { questionId: likertId, data: '' },
      { questionId: openId, data: '  ' },
    ]
    expect((await surveys.answer(body.token, answer, student)).status).toBe(400)
  })

  test('an open question only accepts text', async ({ request }) => {
    const surveys = api(request)
    const { token, likertId, openId } = await setupSurvey(request)

    const answer = [
      { questionId: likertId, data: '5' },
      { questionId: openId, data: ['not', 'text'] },
    ]
    expect((await surveys.answer(token, answer, student)).status).toBe(400)
  })

  test('results can be filtered by the grouping question', async ({ request }) => {
    const surveys = api(request)
    const id = await surveys.create()
    const grouping = {
      type: 'SINGLE_CHOICE',
      secondaryType: 'GROUPING',
      required: true,
      data: {
        label: { en: 'Team' },
        options: [
          { id: 'a', label: { en: 'A' } },
          { id: 'b', label: { en: 'B' } },
        ],
      },
      public: false,
    }
    const { body } = await surveys.setQuestions(id, [likert, grouping])
    const [likertId, groupingId] = body.questions.map((q: { id: number }) => q.id)
    expect(body.questions[1].secondaryType).toBe('GROUPING')

    const answer = (group: string, value: string) => [
      { questionId: groupingId, data: group },
      { questionId: likertId, data: value },
    ]
    await surveys.answer(body.token, answer('a', '5'), student)
    await surveys.answer(body.token, answer('b', '1'), studentHenri)

    const { body: results } = await surveys.managedResults(id, admin, 'b')
    expect(results.responseCount).toBe(1)
    expect(results.feedbacks[0].data).toContainEqual({ questionId: likertId, data: '1' })
  })

  test('open answers are published only after the survey closes', async ({ request }) => {
    const surveys = api(request)
    const { id, openId } = await setupSurvey(request)

    expect((await surveys.setPublicity(id, openId, true)).status).toBe(403)
    await surveys.update(id, { opensAt: subDays(new Date(), 3), closesAt: subDays(new Date(), 1) })
    expect((await surveys.setPublicity(id, openId, true)).status).toBe(200)
  })

  test('a closed survey can be renamed', async ({ page, loginAs, request }) => {
    const surveys = api(request)
    const { id } = await setupSurvey(request)
    await surveys.update(id, { opensAt: subDays(new Date(), 3), closesAt: subDays(new Date(), 1) })

    await loginAs(teacher)
    await page.goto(`/standalone-surveys/${id}`)
    await byDataCy(page, 'standalone-survey-edit').click()
    await textField(page, 'formik-locales-field-en-name').fill('Staff survey 2026')
    await page.getByRole('dialog').locator('button[type="submit"]').click()

    await expect.poll(async () => (await surveys.get(id)).body.name.en).toBe('Staff survey 2026')
  })

  test('the description is shown to respondents as markdown', async ({ page, loginAs, request }) => {
    const { id, token } = await setupSurvey(request)

    await loginAs(teacher)
    await page.goto(`/standalone-surveys/${id}`)
    await byDataCy(page, 'standalone-survey-edit').click()
    await textField(page, 'formik-locales-field-en-description').fill('Answer by **Friday**')
    await page.getByRole('dialog').locator('button[type="submit"]').click()
    await expect.poll(async () => (await api(request).get(id)).body.description.en).toBe('Answer by **Friday**')

    await loginAs(student)
    await page.goto(`/survey/${token}/henkilostokysely`)
    await expect(byDataCy(page, 'standalone-survey-description').locator('strong')).toHaveText('Friday')
  })

  test('only visibility can be changed once the survey has opened', async ({ request }) => {
    const surveys = api(request)
    const { id, likertId } = await setupSurvey(request)
    const { body } = await surveys.get(id)
    const current = body.questions.map(
      ({ id: questionId, type, required, data }: { id: number; type: string; required: boolean; data: unknown }) => ({
        id: questionId,
        type,
        required,
        data,
      })
    )

    const relabelled = [{ ...current[0], data: { label: { en: 'I love my job' } } }, current[1]]
    expect((await surveys.setQuestions(id, relabelled, teacher)).status).toBe(403)
    expect((await surveys.setQuestions(id, current, teacher)).status).toBe(403)
    expect((await surveys.setPublicity(id, likertId, false, teacher)).status).toBe(200)
    expect((await surveys.setQuestions(id, relabelled, admin)).status).toBe(200)
  })

  test('refuses a question save based on an outdated version', async ({ request }) => {
    const surveys = api(request)
    const { id } = await setupSurvey(request)
    const { body } = await surveys.get(id)
    const current = body.questions.map(
      ({ id: questionId, type, required, data }: { id: number; type: string; required: boolean; data: unknown }) => ({
        id: questionId,
        type,
        required,
        data,
      })
    )

    const saved = await surveys.putQuestions(id, { questions: current, questionsVersion: body.questionsVersion })
    expect(saved.status).toBe(200)
    const stale = await surveys.putQuestions(id, {
      questions: [...current, { clientId: 'late', ...open }],
      questionsVersion: body.questionsVersion,
    })
    expect(stale.status).toBe(409)
    expect((await surveys.get(id)).body.questions).toHaveLength(2)
  })

  test('questions are copied only into an empty survey from a survey the user manages', async ({ request }) => {
    const surveys = api(request)
    const { id: sourceId, likertId, openId } = await setupSurvey(request)
    await surveys.update(sourceId, { opensAt: subDays(new Date(), 3), closesAt: subDays(new Date(), 1) })
    await surveys.setPublicity(sourceId, openId, true)
    const targetId = await surveys.create({ opensAt: addDays(new Date(), 1) })
    const othersId = await surveys.create({ responsibleUserIds: [admin.hyPersonSisuId] })
    await surveys.setQuestions(othersId, [likert])

    const sourceIds = (await surveys.copySources(teacher)).body.map((s: { id: number }) => s.id)
    expect(sourceIds).toContain(sourceId)
    expect(sourceIds).not.toContain(targetId)
    expect(sourceIds).not.toContain(othersId)
    expect((await surveys.copyQuestions(targetId, othersId)).status).toBe(403)

    const { status, body } = await surveys.copyQuestions(targetId, sourceId)
    expect(status).toBe(200)
    expect(body.questions.map((q: { data: { label: { en: string } } }) => q.data.label.en)).toEqual([
      'I like my job',
      'Anything else?',
    ])
    expect(body.questions.map((q: { id: number }) => q.id)).not.toContain(likertId)
    expect(body.publicQuestionIds).toEqual([body.questions[0].id])

    expect((await surveys.copyQuestions(targetId, sourceId)).status).toBe(409)
    expect((await surveys.get(sourceId)).body.publicQuestionIds).toEqual([likertId, openId])
  })

  test('a responsible person copies questions in the editor', async ({ page, loginAs, request }) => {
    const surveys = api(request)
    const sourceId = await surveys.create({ name: { en: 'Staff survey 2025' } })
    await surveys.setQuestions(sourceId, [likert, open])
    const targetId = await surveys.create({ opensAt: addDays(new Date(), 1) })

    await loginAs(teacher)
    await page.goto(`/standalone-surveys/${targetId}/edit`)
    await page
      .getByRole('listitem')
      .filter({ hasText: 'Staff survey 2025' })
      .getByRole('button', { name: 'Copy' })
      .click()
    await expect(contains(page, 'Anything else?', '[role="dialog"]')).toBeVisible()
    await contains(page, 'Copy 2 questions', 'button').click()

    await expect(contains(page, 'I like my job')).toBeVisible()
    await expect(contains(page, 'How would you like to start?')).toBeHidden()
  })

  test('without earlier surveys the start screen only offers starting from scratch', async ({
    page,
    loginAs,
    request,
  }) => {
    const targetId = await api(request).create({ opensAt: addDays(new Date(), 1) })

    await loginAs(teacher)
    await page.goto(`/standalone-surveys/${targetId}/edit`)
    await expect(contains(page, 'Start from scratch')).toBeVisible()
    await expect(contains(page, 'Copy the questions from an earlier survey')).toBeHidden()

    await contains(page, 'Add textual content', 'button').click()
    await expect(contains(page, 'How would you like to start?')).toBeHidden()
  })

  test('a duplicated survey gets copies of the questions', async ({ request }) => {
    const surveys = api(request)
    const { id: sourceId, likertId } = await setupSurvey(request)
    const duplicateId = await surveys.create({ opensAt: addDays(new Date(), 1), sourceSurveyId: sourceId })

    const { body } = await surveys.get(duplicateId)
    expect(body.questions.map((q: { data: { label: { en: string } } }) => q.data.label.en)).toEqual([
      'I like my job',
      'Anything else?',
    ])
    expect(body.questions.map((q: { id: number }) => q.id)).not.toContain(likertId)
    expect(body.publicQuestionIds).toEqual([body.questions[0].id])
  })

  test('admin duplicates a survey with its year bumped', async ({ page, loginAs, request }) => {
    const surveys = api(request)
    const sourceId = await surveys.create({ name: { en: 'Staff survey 2025' } })
    await surveys.setQuestions(sourceId, [likert, open])

    await loginAs(admin)
    await page.goto('/admin/standalone-surveys')
    await page.getByRole('button', { name: 'Duplicate Staff survey 2025' }).first().click()
    await expect(contains(page, '2 questions are copied', '[role="dialog"]')).toBeVisible()
    await expect(textField(page, 'formik-locales-field-en-name')).toHaveValue('Staff survey 2026')
  })
})
