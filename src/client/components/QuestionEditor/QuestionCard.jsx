import { canHaveFollowUps } from '@common/questionConditions'
import { Add, DeleteOutlined, EditOutlined, FileCopyOutlined } from '@mui/icons-material'
import {
  Box,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useField, useFormikContext } from 'formik'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LANGUAGES } from '../../util/common'
import { getLanguageValue } from '../../util/languageUtils'
import { useQuestionLanguage } from '../../util/questionLanguageContext'
import { useTranslationContext } from '../../util/translationContext'
import ConfirmDialog from '../common/ConfirmDialog'
import { ContentCard } from '../common/ContentCard'
import FormikRadioButtons from '../common/FormikRadioButtons'
import FormikSwitch from '../common/FormikSwitch'
import { NorButton } from '../common/NorButton'
import QuestionPublicityToggle from '../common/QuestionPublicityToggle'
import ChoiceEditor from './ChoiceEditor'
import { ConditionEditor, FOLLOW_UP_ROW_INDENT, FollowUpsContext, NO_ESCAPE, RemoveFollowUpsChoice } from './FollowUps'
import LikertEditor from './LikertEditor'
import LikertPreview from './LikertPreview'
import MultipleChoicePreview from './MultipleChoicePreview'
import OpenEditor from './OpenEditor'
import OpenPreview from './OpenPreview'
import OrderButtons from './OrderButtons'
import SingleChoicePreview from './SingleChoicePreview'
import TextEditor from './TextEditor'
import TextPreview from './TextPreview'
import { getEmptyOptions, getQuestionId, getQuestionLabel, hasMissingOptions, isEmptyOption } from './utils'

const editorComponentByType = {
  LIKERT: LikertEditor,
  OPEN: OpenEditor,
  TEXT: TextEditor,
  MULTIPLE_CHOICE: ChoiceEditor,
  SINGLE_CHOICE: ChoiceEditor,
}

const previewComponentByType = {
  LIKERT: LikertPreview,
  OPEN: OpenPreview,
  TEXT: TextPreview,
  MULTIPLE_CHOICE: MultipleChoicePreview,
  SINGLE_CHOICE: SingleChoicePreview,
}

const getTitleByType = (question, t) => {
  const mapping = {
    LIKERT: t('questionEditor:likertQuestion'),
    OPEN: t('questionEditor:openQuestion'),
    TEXT: t('questionEditor:textualContent'),
    MULTIPLE_CHOICE: t('questionEditor:multipleChoiceQuestion'),
    SINGLE_CHOICE: t('questionEditor:singleChoiceQuestion'),
  }

  const grouping = question.secondaryType === 'GROUPING'

  return grouping ? t('groups:groupingQuestion') : mapping[question.type]
}

const ActionsContainer = ({ divider, children }) => (
  <div>
    {divider && <Divider />}
    <Box
      sx={{
        mt: divider ? 2 : 0,
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'stretch', sm: 'center' },
        gap: '1rem',
      }}
    >
      {children}
    </Box>
  </div>
)

const EditActions = ({ showPublicity, showRequiredToggle, name, publicityConfigurable, isPublic }) => {
  const { t } = useTranslation()
  const context = useTranslationContext()
  const requiredInfoId = useId()

  return (
    <>
      {showPublicity && (
        <Box sx={{ mr: { xs: 0, sm: '2rem' }, display: 'flex', alignItems: 'center', minHeight: '38px' }}>
          {publicityConfigurable ? (
            <FormikRadioButtons
              name={`${name}.public`}
              aria-label={t('publicQuestions:title')}
              options={[
                { label: t('common:publicInfo', { context }), value: true },
                { label: t('common:notPublicInfo', { context }), value: false },
              ]}
              valueMapper={value => value === 'true'}
            />
          ) : (
            <Typography variant="body1" color="textSecondary">
              {isPublic ? t('common:publicInfo', { context }) : t('common:notPublicInfo', { context })}
            </Typography>
          )}
        </Box>
      )}
      {showRequiredToggle && (
        <Box sx={{ maxWidth: '24rem' }}>
          <FormikSwitch
            label={t('common:required')}
            name={`${name}.required`}
            inputProps={{ 'aria-describedby': requiredInfoId }}
          />
          <Typography id={requiredInfoId} variant="body2" sx={{ color: 'text.secondary' }}>
            {t('questionEditor:requiredInfo', { context })}
          </Typography>
        </Box>
      )}
    </>
  )
}

const QuestionCard = ({
  name,
  onRemove,
  onMoveUp,
  onMoveDown,
  onCopy,
  isEditing = false,
  isNew = false,
  onStartEditing,
  onStopEditing,
  onCancelEditing,
  moveUpDisabled = false,
  moveDownDisabled = false,
  onPublicityToggle,
  editorLevel,
  onCancelledNewExited,
  flat = false,
  parent,
  followUps = [],
  onAddFollowUp,
}) => {
  const { t } = useTranslation()
  const language = useQuestionLanguage()
  const [field, , helpers] = useField(name)
  const { setFieldValue } = useFormikContext()
  const { value: question } = field

  const EditorComponent = editorComponentByType[question.type]
  const PreviewComponent = previewComponentByType[question.type]

  const title = getTitleByType(question, t)

  const canEdit = question.editable === true
  const isGrouping = question.secondaryType === 'GROUPING'
  const isText = question.type === 'TEXT'
  const canDuplicate = !isGrouping

  const requiredConfigurable = question.type !== 'TEXT' && !isGrouping
  const publicityConfigurable = question.publicityConfigurable && question.type !== 'TEXT' && question.type !== 'OPEN'

  const questionLabel = getQuestionLabel(question, language)
  const isFollowUp = Boolean(question.condition)

  const actionLabel = key => (questionLabel ? t(key, { label: questionLabel }) : undefined)

  const orderButtonsProps = {
    onMoveUp,
    onMoveDown,
    moveUpDisabled,
    moveDownDisabled,
    questionLabel,
    isText,
  }

  const removeLabel = isText ? t('questionEditor:removeTextualContent') : t('questionEditor:removeQuestion')

  // The toggle handler returns false when the change wasn't saved
  // Only `public` is reverted, the question may have been edited while the change was saved
  const handlePublicityToggle = async isPublic => {
    await setFieldValue(`${name}.public`, isPublic)
    if (!(await onPublicityToggle(isPublic))) await setFieldValue(`${name}.public`, !isPublic)
  }

  const [removeDialogOpen, setRemoveDialogOpen] = useState(false)
  const [removeConfirmed, setRemoveConfirmed] = useState(false)
  const [removeFollowUps, setRemoveFollowUps] = useState(true)

  const openRemoveDialog = () => {
    setRemoveFollowUps(true)
    setRemoveDialogOpen(true)
  }

  const handleConfirmRemove = () => {
    setRemoveConfirmed(true)
    setRemoveDialogOpen(false)
  }

  // Remove only after the transition: while the dialog is open the rest of the page is
  // aria-hidden, and Firefox does not announce focus moved into hidden content
  const handleRemoveDialogExited = () => {
    if (removeConfirmed) onRemove(removeFollowUps)
  }

  // The question as it was when editing started, Cancel restores it
  const snapshotRef = useRef(question)
  // Whether the follow-ups of each removed option are removed too, applied when the edit is done
  const removedOptionsRef = useRef({})
  const followUpsContext = {
    followUps,
    onOptionRemoved: (optionId, removeOptionFollowUps) => {
      removedOptionsRef.current[optionId] = removeOptionFollowUps
    },
  }

  const startEditing = () => {
    snapshotRef.current = question
    removedOptionsRef.current = {}
    onStartEditing()
  }

  const editorRef = useRef(null)
  const conditionRef = useRef(null)
  const editButtonRef = useRef(null)
  const skipEditButtonFocusRef = useRef(false)
  const cancelledNewRef = useRef(false)

  // Shown only after a save attempt, and hidden again as soon as an option gets some text
  const [missingOptionsErrorRequested, setMissingOptionsErrorRequested] = useState(false)
  const showMissingOptionsError = missingOptionsErrorRequested && hasMissingOptions(question)
  const [conditionErrorRequested, setConditionErrorRequested] = useState(false)
  const [emptyOptionsDialogOpen, setEmptyOptionsDialogOpen] = useState(false)
  const [emptyOptionsRemovalConfirmed, setEmptyOptionsRemovalConfirmed] = useState(false)
  const emptyOptionCount = getEmptyOptions(question).length

  const handleCancelEditing = () => {
    if (!isNew) {
      const snapshot = snapshotRef.current
      // Keep an ID the question got from a save that finished while editing
      helpers.setValue(question.id && !snapshot.id ? { ...snapshot, id: question.id } : snapshot)
    }
    setMissingOptionsErrorRequested(false)
    setConditionErrorRequested(false)
    removedOptionsRef.current = {}
    skipEditButtonFocusRef.current = false
    cancelledNewRef.current = isNew
    onCancelEditing(isNew)
  }

  const stopEditing = async (current = question) => {
    // The question save doesn't change an existing question's publicity, so it's saved first.
    // If that fails, the dialog stays open with the publicity as it was
    const previousPublic = snapshotRef.current.public
    if (current.id && current.public !== previousPublic && !(await onPublicityToggle(current.public))) {
      await helpers.setValue({ ...current, public: previousPublic })
      return
    }
    setMissingOptionsErrorRequested(false)
    setConditionErrorRequested(false)
    // A new question's dialog was opened from an add button, which QuestionEditor focuses again.
    // The grouping question's add button is gone by then, so its edit button is focused
    skipEditButtonFocusRef.current = isNew && !isGrouping
    cancelledNewRef.current = false
    onStopEditing(isNew, {
      question: current,
      previous: snapshotRef.current,
      removedOptions: removedOptionsRef.current,
    })
  }

  const handleStopEditing = () => {
    if (isFollowUp && question.condition.optionIds.length === 0) {
      setConditionErrorRequested(true)
      requestAnimationFrame(() => conditionRef.current?.focus())
      return
    }

    if (hasMissingOptions(question)) {
      setMissingOptionsErrorRequested(true)
      // Wait for the error text to render, so that it is read as the button's description
      requestAnimationFrame(() => editorRef.current?.focusMissingOptions?.())
      return
    }

    if (emptyOptionCount > 0) {
      setEmptyOptionsRemovalConfirmed(false)
      setEmptyOptionsDialogOpen(true)
      return
    }

    void stopEditing()
  }

  const handleConfirmEmptyOptionsRemoval = () => {
    setEmptyOptionsRemovalConfirmed(true)
    setEmptyOptionsDialogOpen(false)
  }

  // Save only after the confirmation has closed and returned focus to the save button,
  // so that closing the question dialog restores focus as after a normal save
  const handleEmptyOptionsDialogExited = async () => {
    if (!emptyOptionsRemovalConfirmed) return

    const withoutEmptyOptions = {
      ...question,
      data: { ...question.data, options: question.data.options.filter(option => !isEmptyOption(option)) },
    }
    await helpers.setValue(withoutEmptyOptions)
    await stopEditing(withoutEmptyOptions)
  }

  const handleDialogExited = () => {
    if (cancelledNewRef.current) {
      onCancelledNewExited?.()
    } else if (!skipEditButtonFocusRef.current) {
      editButtonRef.current?.focus()
    }
  }

  // On narrow screens the settings and buttons would leave little room for the content,
  // so the whole dialog scrolls instead of only its content
  const isNarrow = useMediaQuery(theme => theme.breakpoints.down('sm'))

  const dialogTitleId = useId()
  const editTitle = question.type === 'TEXT' ? t('questionEditor:editTextualContent') : t('questionEditor:editQuestion')
  const dialogTitle = isNew ? t('questionEditor:addQuestionType', { type: title.toLowerCase() }) : editTitle

  const publicityToggle = question.type !== 'TEXT' && question.type !== 'OPEN' && !isEditing && (
    <QuestionPublicityToggle
      questionId={question.id}
      checked={question.public}
      disabled={!question.publicityConfigurable || !question.id}
      onChange={() => void handlePublicityToggle(!question.public)}
      questionLabel={questionLabel}
    />
  )
  const sourceChip = question.chip && <Chip label={t(question.chip)} variant="outlined" />

  const dialogs = (
    <>
      <Dialog
        open={isEditing}
        onClose={handleCancelEditing}
        maxWidth={false}
        fullWidth
        scroll={isNarrow ? 'body' : 'paper'}
        aria-labelledby={dialogTitleId}
        // Move focus only after the transitions: while the dialog is open the rest of the page
        // is aria-hidden, and Firefox does not announce focus moved into hidden content
        slotProps={{
          transition: {
            onEntered: () => editorRef.current?.focusFirst?.(),
            onExited: handleDialogExited,
          },
        }}
      >
        <DialogTitle id={dialogTitleId}>{dialogTitle}</DialogTitle>
        <DialogContent>
          {isFollowUp && parent && (
            <ConditionEditor ref={conditionRef} name={name} parent={parent} showError={conditionErrorRequested} />
          )}
          <FollowUpsContext value={followUpsContext}>
            <EditorComponent
              ref={editorRef}
              name={name}
              languages={LANGUAGES}
              editorLevel={editorLevel}
              showMissingOptionsError={showMissingOptionsError}
            />
          </FollowUpsContext>
        </DialogContent>
        <DialogActions sx={{ p: '1.5rem' }}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              flexWrap: 'wrap',
              alignItems: { xs: 'stretch', sm: 'flex-start' },
              gap: '1rem',
              width: '100%',
            }}
          >
            <EditActions
              showPublicity={!isText}
              // Until the question's first save returns, the save would ignore a publicity change
              publicityConfigurable={
                publicityConfigurable && (isNew || Boolean(question.id)) && (!parent || Boolean(parent.public))
              }
              isPublic={question.public}
              showRequiredToggle={requiredConfigurable}
              name={name}
            />
            <Box
              sx={{
                ml: { xs: 0, sm: 'auto' },
                alignSelf: { xs: 'stretch', sm: 'flex-end' },
                display: 'flex',
                gap: '1rem',
              }}
            >
              <NorButton data-testid="question-card-save-edit" color="primary" onClick={handleStopEditing}>
                {t('questionEditor:done')}
              </NorButton>
              <NorButton data-testid="question-card-cancel-edit" color="cancel" onClick={handleCancelEditing}>
                {t('common:cancel')}
              </NorButton>
            </Box>
          </Box>
        </DialogActions>
        <ConfirmDialog
          open={emptyOptionsDialogOpen}
          onClose={() => setEmptyOptionsDialogOpen(false)}
          onConfirm={handleConfirmEmptyOptionsRemoval}
          onExited={handleEmptyOptionsDialogExited}
          title={t('questionEditor:removeEmptyOptionsTitle')}
          content={t(
            emptyOptionCount === 1
              ? 'questionEditor:removeEmptyOptionsConfirmationOne'
              : 'questionEditor:removeEmptyOptionsConfirmationMany',
            { count: emptyOptionCount }
          )}
          confirmLabel={t('questionEditor:removeEmptyOptionsAndSave')}
          testId="question-card-remove-empty-options"
        />
      </Dialog>
      <ConfirmDialog
        open={removeDialogOpen}
        onClose={() => setRemoveDialogOpen(false)}
        onConfirm={handleConfirmRemove}
        // The remove button disappears with the card, so focus is moved elsewhere by onRemove
        disableRestoreFocus={removeConfirmed}
        onExited={handleRemoveDialogExited}
        title={t('questionEditor:removeQuestionConfirmationTitle')}
        content={
          <>
            {questionLabel
              ? t(
                  isText
                    ? 'questionEditor:removeTextualContentLabelConfirmation'
                    : 'questionEditor:removeQuestionLabelConfirmation',
                  { label: questionLabel }
                )
              : t(
                  isText
                    ? 'questionEditor:removeTextualContentConfirmation'
                    : 'questionEditor:removeQuestionConfirmation'
                )}
            {followUps.length > 0 && (
              <RemoveFollowUpsChoice count={followUps.length} checked={removeFollowUps} onChange={setRemoveFollowUps} />
            )}
          </>
        }
        confirmLabel={removeLabel}
        confirmColor="error"
        testId="question-card-remove"
      />
    </>
  )

  if (flat && isFollowUp) {
    const label = getLanguageValue(question.data?.label, language) || t('questionEditor:label')
    const publicity = t(question.public ? 'common:public' : 'common:notPublic')

    return (
      <Box
        sx={{
          display: 'flex',
          flexWrap: { xs: 'wrap', sm: 'nowrap' },
          alignItems: 'flex-start',
          gap: 2,
          py: 1,
          pl: FOLLOW_UP_ROW_INDENT,
          pr: 1,
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography fontWeight="medium">{label}</Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mt: 0.25 }}>
            {title} · {publicity}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <NorButton
            color="secondary"
            size="small"
            onClick={startEditing}
            ref={editButtonRef}
            aria-label={actionLabel('questionEditor:editQuestionLabel')}
          >
            {t('common:edit')}
          </NorButton>
          <NorButton
            color="cancel"
            size="small"
            onClick={openRemoveDialog}
            aria-label={actionLabel('questionEditor:removeQuestionLabel')}
          >
            {removeLabel}
          </NorButton>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', minWidth: 96 }}>
            <OrderButtons {...orderButtonsProps} />
          </Box>
        </Box>
        {dialogs}
      </Box>
    )
  }

  // The grouping question is a section of the grouping card, not a card of its own
  const Container = isGrouping || flat ? Box : ContentCard
  let containerSx = { mt: '0.5rem' }
  if (isGrouping) containerSx = { pt: 2 }
  else if (flat) containerSx = undefined

  return (
    <Container sx={containerSx}>
      {!isGrouping && flat && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 2 }}>
          <Chip label={title} variant="outlined" />
          {publicityToggle}
          {sourceChip}
        </Box>
      )}
      {!isGrouping && !flat && (
        <Grid
          container
          direction="row"
          spacing="0.5rem"
          sx={{ justifyContent: 'space-between', alignItems: 'center', mb: '1.5rem' }}
        >
          <Grid size={{ xs: 12, sm: 4 }}>
            <Box sx={{ display: 'flex', gap: '0.5rem' }}>
              <Chip label={title} variant="outlined" />
            </Box>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }} sx={{ display: 'flex', justifyContent: { xs: 'start', sm: 'center' } }}>
            {publicityToggle}
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }} sx={{ display: 'flex', justifyContent: { xs: 'start', sm: 'end' } }}>
            {sourceChip}
          </Grid>
        </Grid>
      )}
      {dialogs}
      <Box sx={{ mb: canEdit ? 2 : 0 }}>
        <PreviewComponent question={question} language={language} />
      </Box>
      {canEdit && (
        <ActionsContainer divider={!flat}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'stretch', sm: 'center' },
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            {canDuplicate && (
              <NorButton
                icon={<FileCopyOutlined />}
                onClick={onCopy}
                color="secondary"
                aria-label={actionLabel(
                  isText ? 'questionEditor:duplicateTextualContentLabel' : 'questionEditor:duplicateQuestionLabel'
                )}
              >
                {t('questionEditor:duplicate')}
              </NorButton>
            )}
            <NorButton
              color="secondary"
              onClick={startEditing}
              data-testid="editQuestion"
              ref={editButtonRef}
              icon={<EditOutlined />}
              aria-label={actionLabel(
                isText ? 'questionEditor:editTextualContentLabel' : 'questionEditor:editQuestionLabel'
              )}
            >
              {t('common:edit')}
            </NorButton>
            <NorButton
              color="cancel"
              onClick={openRemoveDialog}
              data-testid="removeQuestion"
              icon={<DeleteOutlined />}
              aria-label={actionLabel(
                isText ? 'questionEditor:removeTextualContentLabel' : 'questionEditor:removeQuestionLabel'
              )}
            >
              {removeLabel}
            </NorButton>
            {onAddFollowUp && canHaveFollowUps(question) && !isFollowUp && (
              <NorButton
                id={`add-follow-up-${getQuestionId(question)}`}
                color="secondary"
                icon={<Add />}
                onClick={onAddFollowUp}
                aria-haspopup="true"
                aria-label={
                  questionLabel
                    ? t('questionEditor:addFollowUpLabel', { label: questionLabel, ...NO_ESCAPE })
                    : undefined
                }
              >
                {t('questionEditor:addFollowUp')}
              </NorButton>
            )}
          </Box>
          {onMoveUp && <OrderButtons {...orderButtonsProps} />}
        </ActionsContainer>
      )}
    </Container>
  )
}

export default QuestionCard
