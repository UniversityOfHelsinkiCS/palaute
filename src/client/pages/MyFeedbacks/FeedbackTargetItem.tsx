import type { FeedbackTargetForStudent } from '@common/types/feedbackTarget'

import FeedbackGivenIcon from '@mui/icons-material/Check'
import FeedbackNotGivenIcon from '@mui/icons-material/Close'
import NoFeedbackIcon from '@mui/icons-material/Edit'
import FeedbackClosedIcon from '@mui/icons-material/Lock'
import { Box, ListItemText, Chip, Dialog, DialogTitle, ListItem, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { NorButton } from '../../components/common/NorButton'
import useAuthorizedUser from '../../hooks/useAuthorizedUser'
import apiClient from '../../util/apiClient'
import styles from '../../util/chipStyles'
import { SHOW_FEEDBACKS_TO_STUDENTS_ONLY_AFTER_ENDING } from '../../util/common'
import { getCourseCode } from '../../util/courseIdentifiers'
import feedbackTargetCourseIsOngoing from '../../util/feedbackTargetCourseIsOngoing'
import feedbackTargetIsEnded from '../../util/feedbackTargetIsEnded'
import feedbackTargetIsOpen from '../../util/feedbackTargetIsOpen'
import feedbackTargetNotGivingFeedback from '../../util/feedbackTargetNotGivingFeedback'
import { getStartAndEndString } from '../../util/getDateRangeString'
import { getLanguageValue } from '../../util/languageUtils'
import noFeedbackAllowed from '../../util/noFeedbackAllowed'
import { clearDraft, getDraftKey } from '../FeedbackTarget/tabs/FeedbackView/utils'
import { getCourseName } from './utils'

type NoFeedbackActionsProps = {
  editPath: string
  noFeedbackAllowed: boolean
  onNotGivingFeedback: () => void
}

const NoFeedbackActions = ({ editPath, noFeedbackAllowed, onNotGivingFeedback }: NoFeedbackActionsProps) => {
  const { t } = useTranslation()

  return (
    <Box>
      <NorButton
        color="primary"
        to={editPath}
        component={Link}
        data-testid="feedback-item-give-feedback"
        sx={{ mr: '1rem' }}
      >
        {t('userFeedbacks:giveFeedbackButton')}
      </NorButton>
      <NotGivingFeedbackButton noFeedbackAllowed={noFeedbackAllowed} onNotGivingFeedback={onNotGivingFeedback} />
    </Box>
  )
}

type NotGivingFeedbackButtonProps = {
  noFeedbackAllowed: boolean
  onNotGivingFeedback: () => void
}

const NotGivingFeedbackButton = ({ noFeedbackAllowed, onNotGivingFeedback }: NotGivingFeedbackButtonProps) => {
  const { t } = useTranslation()

  if (noFeedbackAllowed) {
    return (
      <NorButton color="error" onClick={onNotGivingFeedback} data-testid="feedback-item-not-giving-feedback">
        {t('userFeedbacks:notGivingFeedbackButton')}
      </NorButton>
    )
  }
  return null
}

type FeedbackGivenActionsProps = {
  editPath: string
  onDelete: () => Promise<void>
  viewPath: string
  notGivingFeedback?: boolean
}

const FeedbackGivenActions = ({ editPath, onDelete, viewPath, notGivingFeedback }: FeedbackGivenActionsProps) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const handleClose = () => {
    setOpen(false)
  }

  const handleSubmit = async () => {
    handleClose()
    await onDelete()
  }

  return (
    <Box>
      <GiveModifyFeedbackButton notGivingFeedback={notGivingFeedback} editPath={editPath} componentLink={Link} />

      <FeedbackSummaryButtonForOpenGivenTarget viewPath={viewPath} />

      <RemoveFeedbackButton notGivingFeedback={notGivingFeedback} setOpen={setOpen} />

      <Dialog data-testid="feedback-item-clear-feedback-dialog" open={open} onClose={handleClose}>
        <DialogTitle>{t('userFeedbacks:clearConfirmationQuestion')}</DialogTitle>
        <NorButton
          data-testid="feedback-item-view-feedback-cancel"
          onClick={handleClose}
          color="primary"
          sx={{ m: 1, mt: 0 }}
        >
          {t('userFeedbacks:no')}
        </NorButton>
        <NorButton
          data-testid="feedback-item-view-feedback-confirm"
          onClick={handleSubmit}
          color="primary"
          autoFocus
          sx={{ m: 1, mt: 0 }}
        >
          {t('userFeedbacks:yes')}
        </NorButton>
      </Dialog>
    </Box>
  )
}

type GiveModifyFeedbackButtonProps = {
  notGivingFeedback?: boolean
  editPath: string
  componentLink: typeof Link
}

const GiveModifyFeedbackButton = ({ notGivingFeedback, editPath, componentLink }: GiveModifyFeedbackButtonProps) => {
  const { t } = useTranslation()

  if (notGivingFeedback) {
    return (
      <NorButton
        color="primary"
        to={editPath}
        component={componentLink}
        data-testid="feedback-item-give-feedback"
        sx={{ mr: '1rem' }}
      >
        {t('userFeedbacks:giveFeedbackButton')}
      </NorButton>
    )
  }
  return (
    <NorButton
      data-testid="feedback-item-modify-feedback"
      color="secondary"
      component={componentLink}
      to={editPath}
      sx={{ mr: '1rem' }}
    >
      {t('userFeedbacks:modifyFeedbackButton')}
    </NorButton>
  )
}

type RemoveFeedbackButtonProps = {
  notGivingFeedback?: boolean
  setOpen: (open: boolean) => void
}

const RemoveFeedbackButton = ({ notGivingFeedback, setOpen }: RemoveFeedbackButtonProps) => {
  const { t } = useTranslation()

  const handleOpen = () => {
    setOpen(true)
  }

  if (notGivingFeedback) {
    return null
  }
  return (
    <NorButton data-testid="feedback-item-clear-feedback" color="error" onClick={handleOpen}>
      {t('userFeedbacks:clearFeedbackButton')}
    </NorButton>
  )
}

type FeedbackSummaryButtonForOpenGivenTargetProps = {
  viewPath: string
}

const FeedbackSummaryButtonForOpenGivenTarget = ({ viewPath }: FeedbackSummaryButtonForOpenGivenTargetProps) => {
  const { t } = useTranslation()

  if (!SHOW_FEEDBACKS_TO_STUDENTS_ONLY_AFTER_ENDING) {
    return (
      <NorButton
        data-testid="feedback-item-view-feedback"
        color="secondary"
        component={Link}
        to={viewPath}
        sx={{ mr: '1rem' }}
      >
        {t('userFeedbacks:viewFeedbackSummary')}
      </NorButton>
    )
  }
  return null
}

type FeedbackEndedActionsProps = {
  viewPath: string
}

const FeedbackEndedActions = ({ viewPath }: FeedbackEndedActionsProps) => {
  const { t } = useTranslation()

  return (
    <NorButton color="secondary" component={Link} to={viewPath}>
      {t('userFeedbacks:viewFeedbackSummary')}
    </NorButton>
  )
}

type ContinuousFeedbackActionsProps = {
  viewPath: string
}

const ContinuousFeedbackActions = ({ viewPath }: ContinuousFeedbackActionsProps) => {
  const { t } = useTranslation()

  return (
    <NorButton color="primary" component={Link} to={viewPath} data-testid="giveContinuousFeedback">
      {t('userFeedbacks:giveContinuousFeedback')}
    </NorButton>
  )
}

const FeedbackGivenChip = () => {
  const { t } = useTranslation()

  return (
    <Chip
      variant="outlined"
      icon={<FeedbackGivenIcon />}
      label={t('userFeedbacks:feedbackGivenChip')}
      color="primary"
      sx={styles.success}
    />
  )
}

const NoFeedbackChip = () => {
  const { t } = useTranslation()

  return (
    <Chip
      variant="outlined"
      icon={<NoFeedbackIcon />}
      label={t('userFeedbacks:waitingForFeedbackChip')}
      sx={styles.shimmering}
    />
  )
}

const FeedbackEndedChip = () => {
  const { t } = useTranslation()

  return <Chip variant="outlined" icon={<FeedbackClosedIcon />} label={t('userFeedbacks:feedbackEndedChip')} />
}

const FeedbackNotStartedChip = () => {
  const { t } = useTranslation()

  return <Chip variant="outlined" icon={<FeedbackClosedIcon />} label={t('userFeedbacks:feedbackNotStartedChip')} />
}

const ContinuousFeedbackChip = () => {
  const { t } = useTranslation()

  return (
    <Chip
      variant="outlined"
      icon={<NoFeedbackIcon />}
      label={t('userFeedbacks:continuousFeedbackChip')}
      sx={styles.shimmeringSecondary}
    />
  )
}

const FeedbackResponseChip = () => {
  const { t } = useTranslation()

  return (
    <Chip
      variant="outlined"
      icon={<FeedbackGivenIcon />}
      label={t('userFeedbacks:feedbackResponseGiven')}
      sx={styles.success}
    />
  )
}

const NoFeedbackGivenChip = () => {
  const { t } = useTranslation()

  return (
    <Chip
      variant="outlined"
      icon={<FeedbackNotGivenIcon sx={{ color: theme => theme.palette.chipError.main }} />}
      label={t('userFeedbacks:noFeedbackGivenChip')}
      sx={styles.error}
    />
  )
}

type PeriodInfoAdditionProps = {
  isEnded: boolean
}

const PeriodInfoAddition = ({ isEnded }: PeriodInfoAdditionProps) => {
  const { t } = useTranslation()

  if (!isEnded && SHOW_FEEDBACKS_TO_STUDENTS_ONLY_AFTER_ENDING) {
    return <ListItemText primary={t('userFeedbacks:summaryAvailableWhenEnded')} />
  }

  return null
}

type FeedbackTargetItemProps = {
  feedbackTarget: FeedbackTargetForStudent
  divider?: boolean
}

const FeedbackTargetItem = ({ feedbackTarget, divider }: FeedbackTargetItemProps) => {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const { enqueueSnackbar } = useSnackbar()
  const { authorizedUser } = useAuthorizedUser()

  const { id, closesAt, opensAt, feedback, feedbackResponse, courseUnit } = feedbackTarget

  const [startDate, endDate] = getStartAndEndString(opensAt, closesAt)
  const periodInfo = t('common:feedbackOpenPeriod', {
    opensAt: startDate,
    closesAt: endDate,
  })

  const courseName = getCourseName(feedbackTarget, t)
  const visibleCourseCode = getCourseCode(courseUnit)
  const translatedName = getLanguageValue(courseName, i18n.language)

  const editPath = `/targets/${id}/feedback`
  const continuousPath = `/targets/${id}/continuous-feedback`
  const viewPath = `/targets/${id}/results`

  const feedbackGiven = Boolean(feedback)
  const feedbackResponseGiven = (feedbackResponse?.length ?? 0) > 3
  const isOpen = feedbackTargetIsOpen(feedbackTarget)
  const isEnded = feedbackTargetIsEnded(feedbackTarget)
  const notStarted = feedbackTargetCourseIsOngoing(feedbackTarget) && !isOpen
  const noFeedbackAllowedEnabled = noFeedbackAllowed(feedbackTarget)
  const notGivingFeedback = feedbackTargetNotGivingFeedback(feedbackTarget)
  const { continuousFeedbackEnabled } = feedbackTarget

  const onDelete = async () => {
    try {
      await apiClient.delete(`/feedbacks/${feedback?.id}`)
    } catch {
      enqueueSnackbar(t('common:unknownError'), { variant: 'error' })
      return
    }

    // Otherwise unsent edits to the deleted feedback would reappear when the form is opened
    if (authorizedUser) clearDraft(getDraftKey(authorizedUser.id, id))
    // Removed rather than invalidated: an invalidated copy would still be shown while it is
    // refetched, and the form only reads its initial values once, so the deleted answers would stay
    queryClient.removeQueries({ queryKey: ['feedbackTarget', String(id)] })
    queryClient.invalidateQueries({ queryKey: ['feedbackTargetsForStudent'] })
    // Invalidate the waiting feedback count for the student
    queryClient.invalidateQueries({ queryKey: ['myFeedbacksWaitingFeedbackCount'] })

    enqueueSnackbar(t('userFeedbacks:deleted'), { variant: 'success' })
  }

  const onNotGivingFeedback = async () => {
    await apiClient.put(`/feedback-targets/${feedbackTarget.id}/not-giving-feedback`)
    queryClient.invalidateQueries({ queryKey: ['feedbackTargetsForStudent'] })
    enqueueSnackbar(t('userFeedbacks:noFeedbackGiven'), { variant: 'success' })
  }

  return (
    <ListItem
      data-testid={`feedback-item-${feedbackTarget.id}`}
      sx={{ display: 'flex', flexDirection: 'column', alignItems: 'start' }}
      divider={divider}
      disableGutters
    >
      <Typography variant="body1" fontWeight={600} component="h2">
        {visibleCourseCode} {translatedName}
      </Typography>
      <ListItemText primary={periodInfo} />
      <PeriodInfoAddition isEnded={isEnded} />
      {notStarted && continuousFeedbackEnabled && <ListItemText primary={t('userFeedbacks:continousFeedbackActive')} />}

      <Box
        mt={1}
        mb={1}
        display="flex"
        rowGap="0.4rem"
        columnGap="1rem"
        sx={theme => ({ [theme.breakpoints.down('sm')]: { flexDirection: 'column', alignItems: 'start' } })}
      >
        {isEnded && !feedbackGiven && !notGivingFeedback && <FeedbackEndedChip />}
        {notStarted && !continuousFeedbackEnabled && <FeedbackNotStartedChip />}
        {notStarted && continuousFeedbackEnabled && <ContinuousFeedbackChip />}
        {feedbackGiven && <FeedbackGivenChip />}
        {isOpen && !feedbackGiven && !notGivingFeedback && <NoFeedbackChip />}
        {feedbackResponseGiven && <FeedbackResponseChip />}
        {noFeedbackAllowedEnabled && notGivingFeedback && <NoFeedbackGivenChip />}
      </Box>

      <Box m={-0.5} mt={1}>
        {isEnded && <FeedbackEndedActions viewPath={viewPath} />}
        {notStarted && continuousFeedbackEnabled && <ContinuousFeedbackActions viewPath={continuousPath} />}
        {isOpen && (feedbackGiven || notGivingFeedback) && (
          <FeedbackGivenActions
            editPath={editPath}
            onDelete={onDelete}
            viewPath={viewPath}
            notGivingFeedback={notGivingFeedback}
          />
        )}
        {isOpen && !feedbackGiven && !notGivingFeedback && (
          <NoFeedbackActions
            editPath={editPath}
            noFeedbackAllowed={noFeedbackAllowedEnabled}
            onNotGivingFeedback={onNotGivingFeedback}
          />
        )}
      </Box>
    </ListItem>
  )
}

export default FeedbackTargetItem
