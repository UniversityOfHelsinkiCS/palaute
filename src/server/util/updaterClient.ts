import type { AddCourseRealisationResponse } from '@common/types/admin'

import axios from 'axios'

import { UPDATER_URL } from './config'

const updaterClient0 = axios.create({
  baseURL: UPDATER_URL,
})

const ping = async () => {
  await updaterClient0.get('/ping')
}

const run = async () => {
  await updaterClient0.get('/run')
}

const updateEnrolments = async (id: string) => {
  await updaterClient0.post(`/enrolments/${encodeURIComponent(id)}`)
}

const deleteCourse = async (id: string) => {
  await updaterClient0.delete(`/courses/${encodeURIComponent(id)}`)
}

const addCourse = async (id: string) => {
  const { data } = await updaterClient0.post<AddCourseRealisationResponse>(`/courses/${encodeURIComponent(id)}`)
  return data
}

const updaterClient = { ping, run, updateEnrolments, deleteCourse, addCourse }

export default updaterClient
