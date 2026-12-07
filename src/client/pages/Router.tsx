import { Box } from '@mui/material'
import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { LoadingProgress } from '../components/common/LoadingProgress'
import PageLayout, { PAGE_GUTTERS } from '../components/common/PageLayout'
import useAuthorizedUser from '../hooks/useAuthorizedUser'
import { PUBLIC_COURSE_BROWSER_ENABLED, USER_GUIDE_ENABLED } from '../util/common'
import Admin from './Admin'
import CourseRealisation from './CourseRealisation'
import Summary from './CourseSummary/Summary'
import FeedbackTarget from './FeedbackTarget'
import MyFeedbacks from './MyFeedbacks'
import MyOrganisations from './MyOrganisations/MyOrganisations'
import MyTeaching from './MyTeaching/MyTeaching'
import NorppaFeedback from './NorppaFeedback'
import Organisation from './Organisation'
import Search from './Search/Search'
import AnswerSurvey from './StandaloneSurvey/AnswerSurvey'
import ManageSurvey from './StandaloneSurvey/manage/ManageSurvey'

// Lazy, so the guide's text is loaded only by those who open it
const UserGuide = lazy(() => import('./UserGuide'))

const Home = () => {
  const { authorizedUser, isLoading } = useAuthorizedUser()

  if (isLoading || !authorizedUser) {
    return <LoadingProgress />
  }

  const defaultView = authorizedUser.preferences.defaultView ?? 'feedbacks'

  return <Navigate to={`/${defaultView}`} />
}

const Router = () => (
  <Box sx={{ p: PAGE_GUTTERS, mt: '1rem' }}>
    <Suspense fallback={<LoadingProgress />}>
      <Routes>
        <Route element={<PageLayout width="narrow" />}>
          <Route path="/feedbacks" element={<MyFeedbacks />} />
          <Route path="/targets/:id/*" element={<FeedbackTarget />} />
          <Route path="/cur/:id/*" element={<CourseRealisation />} />
          <Route path="/my-organisations" element={<MyOrganisations />} />
          <Route path="/norppa-feedback" element={<NorppaFeedback />} />
          <Route path="/survey/:token" element={<AnswerSurvey />} />
          <Route path="/survey/:token/:slug/*" element={<AnswerSurvey />} />
          <Route path="/standalone-surveys/:id/*" element={<ManageSurvey />} />
        </Route>
        <Route element={<PageLayout width="wide" />}>
          <Route path="/courses" element={<MyTeaching />} />
          <Route path="/organisations/:code/*" element={<Organisation />} />
          <Route path="/course-summary/*" element={<Summary />} />
          {PUBLIC_COURSE_BROWSER_ENABLED && <Route path="/search" element={<Search />} />}
          {USER_GUIDE_ENABLED && <Route path="/guide/:slug?" element={<UserGuide />} />}
          <Route path="/admin/*" element={<Admin />} />
        </Route>
        <Route path="*" element={<Home />} />
      </Routes>
    </Suspense>
  </Box>
)

export default Router
