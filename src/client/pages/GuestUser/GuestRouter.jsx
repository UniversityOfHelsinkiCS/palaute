import { Box } from '@mui/material'
import { useMemo } from 'react'
import { Navigate, useParams } from 'react-router'
import { Route, Routes, useLocation } from 'react-router-dom'

import PageLayout, { PAGE_GUTTERS } from '../../components/common/PageLayout'
import GuestCourses from './GuestCourses'
import GuestFeedbackTargetView from './GuestFeedbackTargetView'

const useQuery = () => {
  const { search } = useLocation()

  return useMemo(() => new URLSearchParams(search), [search])
}

const ParseToken = () => {
  const { token } = useParams()
  const query = useQuery()
  const userId = query.get('userId')

  window.sessionStorage.setItem('token', token)
  window.sessionStorage.setItem('tokenUser', userId)

  return <Navigate to="/noad/feedbacks" />
}

const GuestRouter = () => (
  <Box sx={{ px: PAGE_GUTTERS, py: 2 }}>
    <Routes>
      <Route path="/" exact element={<Navigate to="/noad/feedbacks" />} />
      <Route path="/token/:token" element={<ParseToken />} />
      <Route element={<PageLayout width="narrow" />}>
        <Route path="/feedbacks" element={<GuestCourses />} />
        <Route path="/targets/:id/*" element={<GuestFeedbackTargetView />} />
      </Route>
    </Routes>
  </Box>
)

export default GuestRouter
