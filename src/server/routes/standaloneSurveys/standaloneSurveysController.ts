import type { QuestionAnswer } from '@common/types/question'

import { Response, Router } from 'express'
import z from 'zod/v4'

import { adminAccess } from '../../middleware/adminAccess'
import { QuestionPublicityBodySchema, QuestionsBodySchema } from '../../services/questions/saveQuestions'
import { assertCanManage, getAccess } from '../../services/standaloneSurveys/access'
import { copyQuestions, getCopySources } from '../../services/standaloneSurveys/copyQuestions'
import {
  getPublicQuestionIds,
  getQuestions,
  getResponsibleUsers,
  getSurveyById,
  getSurveyByToken,
} from '../../services/standaloneSurveys/getSurvey'
import { getLogs } from '../../services/standaloneSurveys/logs'
import { hideAnswers, deleteAnswers } from '../../services/standaloneSurveys/openAnswers'
import {
  canSeePublicResults,
  deleteResponse,
  getOwnResponse,
  getResults,
  saveResponse,
} from '../../services/standaloneSurveys/responses'
import {
  createSurvey,
  deleteSurvey,
  getAllSurveys,
  getSurveysForResponsibleUser,
  setResponsibleUsers,
  updateSurvey,
} from '../../services/standaloneSurveys/surveys'
import { setQuestionPublicity, updateQuestions } from '../../services/standaloneSurveys/updateQuestions'
import { AuthenticatedRequest } from '../../types'
import { ApplicationError } from '../../util/ApplicationError'
import { parseInput } from '../../util/parseInput'

const LocalizedStringSchema = z.object({
  fi: z.string().trim().optional(),
  sv: z.string().trim().optional(),
  en: z.string().trim().optional(),
})

const NameSchema = LocalizedStringSchema.refine(name => Object.values(name).some(Boolean), 'Name is required')

const CreateBodySchema = z.object({
  name: NameSchema,
  description: LocalizedStringSchema.optional(),
  opensAt: z.coerce.date(),
  closesAt: z.coerce.date(),
  responsibleUserIds: z.array(z.string()).min(1),
  sourceSurveyId: z.number().int().optional(),
})

const UpdateBodySchema = z.object({
  name: NameSchema.optional(),
  description: LocalizedStringSchema.optional(),
  opensAt: z.coerce.date().optional(),
  closesAt: z.coerce.date().optional(),
})

const ResponsibleUsersBodySchema = z.object({ userIds: z.array(z.string()).min(1) })

const ResponseBodySchema = z.object({
  data: z
    .array(z.object({ questionId: z.number().int(), data: z.union([z.string(), z.array(z.string())]) }))
    .refine(answers => new Set(answers.map(a => a.questionId)).size === answers.length, 'Duplicate question'),
})

const CopyQuestionsBodySchema = z.object({ sourceSurveyId: z.number().int() })

const ResultsQuerySchema = z.object({ groupId: z.string().optional() })

const OpenAnswerBodySchema = z.object({ questionId: z.number().int(), feedbackContent: z.string() })

const getId = (req: AuthenticatedRequest) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) throw ApplicationError.BadRequest('Invalid id')
  return id
}

const getManagedSurvey = async (req: AuthenticatedRequest) => {
  const survey = await getSurveyById(getId(req))
  const access = assertCanManage(survey, req.user)
  return { survey, access }
}

const toManagementJson = (survey: Awaited<ReturnType<typeof getSurveyById>>, access: ReturnType<typeof getAccess>) => ({
  id: survey.id,
  name: survey.name,
  description: survey.description,
  token: survey.token,
  opensAt: survey.opensAt,
  closesAt: survey.closesAt,
  createdAt: survey.createdAt,
  questionsVersion: survey.questionsVersion,
  questions: getQuestions(survey),
  publicQuestionIds: getPublicQuestionIds(survey),
  responsibleUsers: getResponsibleUsers(survey),
  access,
})

const router = Router()

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  res.send(await getSurveysForResponsibleUser(req.user))
})

router.get('/all', adminAccess, async (_req: AuthenticatedRequest, res: Response) => {
  res.send(await getAllSurveys())
})

router.get('/copy-sources', async (req: AuthenticatedRequest, res: Response) => {
  res.send(await getCopySources(req.user))
})

router.post('/', adminAccess, async (req: AuthenticatedRequest, res: Response) => {
  const { sourceSurveyId, ...body } = parseInput(CreateBodySchema, req.body)
  const source = sourceSurveyId === undefined ? undefined : await getSurveyById(sourceSurveyId)
  const survey = await createSurvey({ ...body, source, user: req.user })
  res.status(201).send({ id: survey.id })
})

router.get('/answer/:token', async (req: AuthenticatedRequest, res: Response) => {
  const survey = await getSurveyByToken(req.params.token)
  const response = await getOwnResponse(survey, req.user)
  const { canManage } = getAccess(survey, req.user)

  res.send({
    id: canManage ? survey.id : undefined,
    name: survey.name,
    description: survey.description,
    opensAt: survey.opensAt,
    closesAt: survey.closesAt,
    questions: getQuestions(survey),
    publicQuestionIds: getPublicQuestionIds(survey),
    response: response ? { data: response.data } : null,
    resultsVisible: canSeePublicResults(survey, !!response),
  })
})

router.put('/answer/:token/response', async (req: AuthenticatedRequest, res: Response) => {
  const { data } = parseInput(ResponseBodySchema, req.body)
  const survey = await getSurveyByToken(req.params.token)
  const response = await saveResponse(survey, req.user, data as QuestionAnswer[])
  res.send({ data: response.data })
})

router.delete('/answer/:token/response', async (req: AuthenticatedRequest, res: Response) => {
  const survey = await getSurveyByToken(req.params.token)
  await deleteResponse(survey, req.user)
  res.sendStatus(204)
})

router.get('/answer/:token/results', async (req: AuthenticatedRequest, res: Response) => {
  const survey = await getSurveyByToken(req.params.token)
  const response = await getOwnResponse(survey, req.user)
  if (!canSeePublicResults(survey, !!response)) throw ApplicationError.Forbidden('Results are not visible yet')

  res.send(await getResults(survey, { publicOnly: true }))
})

router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { survey, access } = await getManagedSurvey(req)
  res.send(toManagementJson(survey, access))
})

router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const body = parseInput(UpdateBodySchema, req.body)
  const { survey } = await getManagedSurvey(req)
  await updateSurvey(survey, body, req.user)
  const updated = await getSurveyById(survey.id)
  res.send(toManagementJson(updated, getAccess(updated, req.user)))
})

router.delete('/:id', adminAccess, async (req: AuthenticatedRequest, res: Response) => {
  const survey = await getSurveyById(getId(req))
  await deleteSurvey(survey)
  res.sendStatus(204)
})

router.put('/:id/questions', async (req: AuthenticatedRequest, res: Response) => {
  const { questions, questionsVersion } = parseInput(QuestionsBodySchema, req.body)
  const { survey } = await getManagedSurvey(req)
  const { createdIds } = await updateQuestions(survey, questions, questionsVersion, req.user)
  const updated = await getSurveyById(survey.id)
  res.send({ ...toManagementJson(updated, getAccess(updated, req.user)), createdIds })
})

router.post('/:id/copy-questions', async (req: AuthenticatedRequest, res: Response) => {
  const { sourceSurveyId } = parseInput(CopyQuestionsBodySchema, req.body)
  const { survey } = await getManagedSurvey(req)
  if (sourceSurveyId === survey.id) throw ApplicationError.BadRequest('Cannot copy a survey into itself')
  await copyQuestions(survey, await getSurveyById(sourceSurveyId), req.user)
  const updated = await getSurveyById(survey.id)
  res.send(toManagementJson(updated, getAccess(updated, req.user)))
})

router.put('/:id/question-publicity', async (req: AuthenticatedRequest, res: Response) => {
  const { questionId, isPublic } = parseInput(QuestionPublicityBodySchema, req.body)
  const { survey } = await getManagedSurvey(req)
  await setQuestionPublicity(survey, questionId, isPublic, req.user)
  const updated = await getSurveyById(survey.id)
  res.send(toManagementJson(updated, getAccess(updated, req.user)))
})

router.put('/:id/responsible-users', async (req: AuthenticatedRequest, res: Response) => {
  const { userIds } = parseInput(ResponsibleUsersBodySchema, req.body)
  const { survey } = await getManagedSurvey(req)
  await setResponsibleUsers(survey, userIds, req.user)
  const updated = await getSurveyById(survey.id)
  res.send(toManagementJson(updated, getAccess(updated, req.user)))
})

router.get('/:id/results', async (req: AuthenticatedRequest, res: Response) => {
  const { groupId } = parseInput(ResultsQuerySchema, req.query)
  const { survey } = await getManagedSurvey(req)
  res.send(await getResults(survey, { publicOnly: false, groupId }))
})

router.put('/:id/hide-answer', async (req: AuthenticatedRequest, res: Response) => {
  const { questionId, feedbackContent, hidden } = parseInput(
    OpenAnswerBodySchema.extend({ hidden: z.boolean() }),
    req.body
  )
  const { survey } = await getManagedSurvey(req)
  res.send({ hidden, count: await hideAnswers(survey, questionId, feedbackContent, hidden) })
})

router.put('/:id/delete-answer', adminAccess, async (req: AuthenticatedRequest, res: Response) => {
  const { questionId, feedbackContent } = parseInput(OpenAnswerBodySchema, req.body)
  const survey = await getSurveyById(getId(req))
  res.send({ count: await deleteAnswers(survey, questionId, feedbackContent) })
})

router.get('/:id/logs', async (req: AuthenticatedRequest, res: Response) => {
  const { survey } = await getManagedSurvey(req)
  res.send(await getLogs(survey.id))
})

export { router as standaloneSurveysRouter }
