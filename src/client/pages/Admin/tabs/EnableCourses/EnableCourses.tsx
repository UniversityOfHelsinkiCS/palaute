import type { AddCourseRealisationResponse, InactiveCourseRealisation } from '@common/types/admin'

import {
  Box,
  Button,
  Link,
  Typography,
  FormGroup,
  FormControlLabel,
  Switch,
  Paper,
  TextField,
  Alert,
  Chip,
  LinearProgress,
} from '@mui/material'
import { isAxiosError } from 'axios'
import { useSnackbar } from 'notistack'
import React, { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import useInactiveCourseRealisations from '../../../../hooks/useInactiveCourseRealisations'
import { switchFocusIndicatorStyle } from '../../../../util/accessibility'
import apiClient from '../../../../util/apiClient'
import queryClient from '../../../../util/queryClient'

const Enable = ({
  cur,
  active,
  setActive,
}: {
  cur: InactiveCourseRealisation
  active: boolean
  setActive: (active: boolean) => void
}) => {
  const { enqueueSnackbar } = useSnackbar()

  const handleSetActive = async () => {
    const confirm = () =>
      window.confirm('Are you sure? Course realisation and associated feedback targets will be deleted immediately.')

    if (active && !confirm()) return

    try {
      await apiClient.put(`/admin/inactive-course-realisations/${cur.id}`, {
        manuallyEnabled: !active,
      })

      setActive(!active)
      enqueueSnackbar('Course realisation status updated', {
        variant: 'success',
      })
    } catch {
      enqueueSnackbar('Something went wrong', { variant: 'error' })
    }
  }

  return (
    <Box sx={{ margin: 'auto 0 auto auto' }}>
      <FormGroup>
        <FormControlLabel
          control={<Switch checked={active} onClick={handleSetActive} sx={switchFocusIndicatorStyle} disableRipple />}
          label={active ? 'Enabled' : 'Disabled'}
          labelPlacement="start"
        />
      </FormGroup>
    </Box>
  )
}

const CourseAccordion = ({ cur }: { cur: InactiveCourseRealisation }) => {
  const [active, setActive] = useState(cur.manuallyEnabled)

  return (
    <Paper sx={{ marginBottom: '0.5rem' }}>
      <Box padding="1rem" display="flex" width="100%">
        <Typography variant="body2" style={{ flexShrink: 0, flexBasis: '15%' }}>
          {cur.id}
        </Typography>
        <Box m={2} />
        <Typography style={{ flexShrink: 0, flexBasis: '30%' }}>{cur.name?.fi}</Typography>
        <Box m={2} />
        <Typography variant="body2">
          {new Date(cur.startDate).toLocaleDateString()}–{new Date(cur.endDate).toLocaleDateString()}
        </Typography>
        <Box m={2} />
        <Enable cur={cur} active={active} setActive={setActive} />
      </Box>
    </Paper>
  )
}

const AddCourseRealisation = () => {
  const [curId, setCurId] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [result, setResult] = useState<{ curId: string; data: AddCourseRealisationResponse } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const id = curId.trim()
    if (!id) return

    setIsAdding(true)
    setResult(null)
    setError(null)
    try {
      const { data } = await apiClient.post<AddCourseRealisationResponse>(
        `/admin/course-realisations/${encodeURIComponent(id)}`
      )
      setResult({ curId: id, data })
      setCurId('')
      await queryClient.invalidateQueries({ queryKey: ['inactiveCourseRealisations'] })
    } catch (e) {
      const message = isAxiosError(e) ? e.response?.data?.error : null
      setError(message ?? 'Something went wrong')
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <Paper sx={{ p: '1rem', mt: '1rem' }}>
      <Typography variant="h6">Add course realisation</Typography>
      <Typography variant="body2" sx={{ mb: '1rem' }}>
        Adds a course realisation from Sisu whose realisation type doesn&apos;t otherwise get a feedback target (e.g. an
        exam) and creates a feedback target for it. Inactive realisation types are enabled from the list below instead.
        The course realisation is kept up to date by the Updater and listed below as enabled. The course unit and
        organisation summaries are updated during the next nightly summary update.
      </Typography>
      <Box component="form" onSubmit={handleSubmit} display="flex" gap="1rem" alignItems="center">
        <TextField
          sx={{ width: '50ch' }}
          label="Course realisation id"
          variant="outlined"
          size="small"
          value={curId}
          onChange={({ target }) => setCurId(target.value)}
          disabled={isAdding}
        />
        <Button type="submit" variant="contained" disabled={isAdding || !curId.trim()}>
          Add and create feedback target
        </Button>
      </Box>
      {isAdding && <LinearProgress sx={{ mt: '1rem' }} />}
      {error && (
        <Alert severity="error" sx={{ mt: '1rem' }}>
          {error}
        </Alert>
      )}
      {result && (
        <Alert severity="success" sx={{ mt: '1rem' }}>
          Course realisation {result.curId} added.
          {!result.data.enrolmentsUpdated && ' No enrolments were found yet, they will be synced by the Updater.'}{' '}
          <Link component={RouterLink} to={`/targets/${result.data.feedbackTargetId}`}>
            Open feedback target
          </Link>
        </Alert>
      )}
    </Paper>
  )
}

const CourseList = React.memo(({ courses }: { courses: InactiveCourseRealisation[] }) =>
  courses.map(cur => <CourseAccordion key={cur.id} cur={cur} />)
)

const EnableCourses = () => {
  const [search, setSearch] = useState('')
  const deferredSearch = React.useDeferredValue(search)

  const { inactiveCourseRealisations, isLoading } = useInactiveCourseRealisations()

  const filteredInactiveCourseRealisations = React.useMemo(
    () =>
      isLoading
        ? []
        : inactiveCourseRealisations.filter(
            cur =>
              cur.id.startsWith(deferredSearch) ||
              cur.name.fi?.includes(deferredSearch) ||
              cur.name.en?.includes(deferredSearch)
          ),
    [deferredSearch, inactiveCourseRealisations]
  )

  return (
    <Box mt="1rem">
      <AddCourseRealisation />
      <Box my="2rem" display="flex" flexDirection="row" gap="1rem" alignItems="center">
        <TextField
          sx={{ width: '50ch' }}
          label="Search by course realisation name or id"
          variant="outlined"
          onChange={({ target }) => setSearch(target.value)}
        />
        <Chip label={filteredInactiveCourseRealisations.length} />
        <Alert sx={{ width: '60ch' }} severity="info">
          Enabled courses will activate during next Updater cycle
        </Alert>
      </Box>

      {isLoading && <LinearProgress />}
      <CourseList courses={filteredInactiveCourseRealisations} />
    </Box>
  )
}

export default EnableCourses
