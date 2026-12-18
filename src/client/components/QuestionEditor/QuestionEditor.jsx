import { getConditionValues } from '@common/questionConditions'
import { Add } from '@mui/icons-material'
import { Menu, MenuItem, Box } from '@mui/material'
import { FieldArray, Form, Formik, useField, useFormikContext } from 'formik'
import React, { useState, useRef, useId } from 'react'
import { useTranslation } from 'react-i18next'

import { focusIndicatorStyle } from '../../util/accessibility'
import { ContentCard } from '../common/ContentCard'
import { NorButton } from '../common/NorButton'
import { FollowUpGroup, FollowUpList } from './FollowUps'
import GroupingQuestionSettings from './GroupingQuestionSettings'
import QuestionCard from './QuestionCard'
import QuestionEditorActions from './QuestionEditorActions'
import useQuestionSaving from './useQuestionSaving'
import {
  conditionKey,
  createFollowUp,
  getFollowUpGroups,
  createQuestion,
  getFollowUpIndexes,
  getQuestionId,
  copyQuestion,
  moveBlock,
  questionCanMoveUp,
  questionCanMoveDown,
  sameFollowUpGroup,
  sortFollowUps,
} from './utils'

const TypeMenu = ({ id, labelledBy, anchorEl, open, onClose, onChooseType, language }) => {
  const { i18n } = useTranslation()
  const t = i18n.getFixedT(language)

  const handleChooseType = type => {
    onClose()
    onChooseType(type)
  }

  return (
    <Menu
      data-testid="question-editor-type-menu"
      id={id}
      anchorEl={anchorEl}
      keepMounted
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: { p: 1 } }, list: { 'aria-labelledby': labelledBy, sx: { padding: '4px 0' } } }}
    >
      <MenuItem
        data-testid="question-editor-type-menu-select-likert"
        onClick={() => handleChooseType('LIKERT')}
        sx={focusIndicatorStyle()}
      >
        {t('questionEditor:likertQuestion')}
      </MenuItem>
      <MenuItem
        data-testid="question-editor-type-menu-select-open-question"
        onClick={() => handleChooseType('OPEN')}
        sx={focusIndicatorStyle()}
      >
        {t('questionEditor:openQuestion')}
      </MenuItem>
      <MenuItem
        data-testid="question-editor-type-menu-select-single-choice"
        onClick={() => handleChooseType('SINGLE_CHOICE')}
        sx={focusIndicatorStyle()}
      >
        {t('questionEditor:singleChoiceQuestion')}
      </MenuItem>
      <MenuItem
        data-testid="question-editor-type-menu-select-multiple-choice"
        onClick={() => handleChooseType('MULTIPLE_CHOICE')}
        sx={focusIndicatorStyle()}
      >
        {t('questionEditor:multipleChoiceQuestion')}
      </MenuItem>
    </Menu>
  )
}

const QuestionEditorForm = ({
  saveChanges,
  handlePublicityToggle,
  actions,
  groupingQuestionSettings,
  groups,
  editorLevel,
  movableGroupingQuestion = false,
  singleCard = false,
  withFollowUps = false,
}) => {
  const addButtonRef = useRef()
  const textContentButtonRef = useRef()
  const addGroupingQuestionButtonRef = useRef(null)
  const { t, i18n } = useTranslation()
  const [questionsField, , questionsHelpers] = useField('questions')
  const { setValues } = useFormikContext()
  const questions = questionsField.value
  const [groupingQuestionField, , groupingQuestionHelpers] = useField('groupingQuestion')
  const [menuOpen, setMenuOpen] = useState(false)
  const [followUpMenu, setFollowUpMenu] = useState(null)
  // Where a new follow-up was added from, focused again when its dialog closes
  const followUpAnchorRef = useRef(null)
  const followUpMenuId = useId()
  const addButtonId = useId()
  const typeMenuId = useId()
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  // An added question that hasn't been through Done yet, cancelling it removes it
  const [newQuestionId, setNewQuestionId] = useState(null)

  const startEditingNew = question => {
    setEditingQuestionId(getQuestionId(question))
    setNewQuestionId(getQuestionId(question))
  }

  const cancelEditing = () => {
    setEditingQuestionId(null)
    setNewQuestionId(null)
  }

  const handleStopEditing = () => {
    if (editingQuestionId) {
      cancelEditing()
      saveChanges()
    }
  }

  const getAddButtonRef = type => (type === 'TEXT' ? textContentButtonRef : addButtonRef)

  // Follow-ups of a private parent are private, as the server makes them. Found by parent, as the
  // questions may have been reordered while saving
  const makePublicityToggle = question => async isPublic => {
    const saved = await handlePublicityToggle(question, isPublic)
    if (saved && !isPublic) {
      const parentId = getQuestionId(question)
      void setValues(values => ({
        ...values,
        questions: values.questions.map(q => (q.condition?.questionId === parentId ? { ...q, public: false } : q)),
      }))
    }
    return saved
  }

  const focusAddFollowUp = parent => document.getElementById(`add-follow-up-${getQuestionId(parent)}`)?.focus()

  const focusFollowUpAnchor = parent => {
    const anchor = followUpAnchorRef.current
    if (anchor?.isConnected) anchor.focus()
    else focusAddFollowUp(parent)
  }

  const openFollowUpMenu = (event, parent, optionIds = []) => {
    followUpAnchorRef.current = event.currentTarget
    setFollowUpMenu({ anchorEl: event.currentTarget, parentId: getQuestionId(parent), optionIds })
  }

  // A follow-up whose condition changed goes to the end of its new group
  const placeEditedFollowUp = (index, parentIndex, { question: edited, previous }) => {
    const next = [...questions]
    next[index] = edited
    if (!sameFollowUpGroup(previous, edited)) {
      const blockEnd = parentIndex + getFollowUpIndexes(next, parentIndex).length
      next.splice(index, 1)
      next.splice(blockEnd, 0, edited)
    }
    void questionsHelpers.setValue(sortFollowUps(next, parentIndex))
  }

  const removeBlock = (index, removeFollowUps) => {
    const followUpIndexes = getFollowUpIndexes(questions, index)
    void questionsHelpers.setValue(
      questions.flatMap((q, i) => {
        if (i === index) return []
        if (followUpIndexes.includes(i)) return removeFollowUps ? [] : [{ ...q, condition: null }]
        return [q]
      })
    )
  }

  // A follow-up left without options is removed if the user chose so, otherwise it becomes a regular
  // question after the block
  const applyRemovedOptions = (index, { question: parent, removedFollowUps }) => {
    const followUpIndexes = getFollowUpIndexes(questions, index)
    if (followUpIndexes.length === 0) return

    const optionIds = getConditionValues(parent)
    const kept = []
    const detached = []
    // Making the parent private in its dialog made its follow-ups private on the server, which
    // `questions` doesn't show yet
    const followUps = followUpIndexes.map(i => (parent.public ? questions[i] : { ...questions[i], public: false }))
    for (const followUp of followUps) {
      const remaining = followUp.condition.optionIds.filter(id => optionIds.includes(id))
      if (remaining.length > 0) {
        kept.push({ ...followUp, condition: { ...followUp.condition, optionIds: remaining } })
      } else if (!removedFollowUps[getQuestionId(followUp)]) {
        detached.push({ ...followUp, condition: null })
      }
    }

    // The parent's options may also have been reordered
    void questionsHelpers.setValue(
      sortFollowUps(
        [
          ...questions.slice(0, index),
          parent,
          ...kept,
          ...detached,
          ...questions.slice(index + 1 + followUpIndexes.length),
        ],
        index
      )
    )
  }

  const getParentProps = (question, index) =>
    withFollowUps
      ? {
          followUps: getFollowUpIndexes(questions, index).map(i => questions[i]),
          onAddFollowUp: event => openFollowUpMenu(event, question),
        }
      : {}

  const isGroupingQuestion = question => question.secondaryType === 'GROUPING'

  const groupingQuestion = movableGroupingQuestion ? questions.find(isGroupingQuestion) : groupingQuestionField.value
  const groupingIndex = questions.findIndex(isGroupingQuestion)

  const addGroupingQuestion = question =>
    movableGroupingQuestion
      ? questionsHelpers.setValue([question, ...questions])
      : groupingQuestionHelpers.setValue(question)

  const removeGroupingQuestion = (removeFollowUps = true) =>
    movableGroupingQuestion ? removeBlock(groupingIndex, removeFollowUps) : groupingQuestionHelpers.setValue(null)

  const renderGroupingQuestionSettings = cardProps => (
    <GroupingQuestionSettings
      groups={groups}
      groupingQuestion={groupingQuestion}
      addButtonRef={addGroupingQuestionButtonRef}
      onAddQuestion={question => {
        addGroupingQuestion(question)
        startEditingNew(question)
      }}
      onRemove={removeFollowUps => {
        removeGroupingQuestion(removeFollowUps)
        cancelEditing()
        saveChanges()
      }}
      onCancelEditing={isNew => {
        if (isNew) removeGroupingQuestion()
        cancelEditing()
      }}
      isEditing={editingQuestionId === getQuestionId(groupingQuestion)}
      isNew={newQuestionId === getQuestionId(groupingQuestion)}
      onStartEditing={() => setEditingQuestionId(getQuestionId(groupingQuestion))}
      onStopEditing={(isNew, change) => {
        if (movableGroupingQuestion && change) applyRemovedOptions(groupingIndex, change)
        handleStopEditing()
      }}
      flat={singleCard}
      {...cardProps}
    />
  )

  const separator = { borderTop: 1, borderColor: 'divider', mt: 3, pt: 3 }
  // Doubled to win over the list's own margin and padding
  const separated = { '&& > * + *': separator }

  const content = (
    <Box display="flex" flexDirection="column" gap={singleCard ? 0 : '1.5rem'} sx={singleCard ? separated : undefined}>
      {groupingQuestionSettings &&
        !(movableGroupingQuestion && groupingQuestion) &&
        renderGroupingQuestionSettings({ name: 'groupingQuestion' })}
      <FieldArray
        name="questions"
        render={arrayHelpers => (
          <>
            {questions.length > 0 && (
              <Box
                component="ul"
                role="list"
                sx={[
                  { listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column' },
                  singleCard ? { '& > li + li': separator } : { gap: '1.5rem' },
                ]}
              >
                {questions.map((question, index) => {
                  // A follow-up is shown under its parent
                  if (question.condition) return null

                  const followUpIndexes = getFollowUpIndexes(questions, index)
                  // Follow-ups move within their group
                  const canMove = i => [
                    sameFollowUpGroup(questions[i - 1], questions[i]),
                    sameFollowUpGroup(questions[i + 1], questions[i]),
                  ]
                  const listCardProps = {
                    name: `questions.${index}`,
                    onMoveUp: () => {
                      void questionsHelpers.setValue(moveBlock(questions, index, -1))
                      saveChanges()
                    },
                    onMoveDown: () => {
                      void questionsHelpers.setValue(moveBlock(questions, index, 1))
                      saveChanges()
                    },
                    moveUpDisabled: !questionCanMoveUp(questions, index),
                    moveDownDisabled: !questionCanMoveDown(questions, index),
                    ...getParentProps(question, index),
                  }

                  const isMovableGroupingQuestion = movableGroupingQuestion && isGroupingQuestion(question)

                  return (
                    <Box component="li" key={getQuestionId(question)}>
                      {isMovableGroupingQuestion ? (
                        renderGroupingQuestionSettings(listCardProps)
                      ) : (
                        <QuestionCard
                          {...listCardProps}
                          onRemove={removeFollowUps => {
                            // Move focus out of the card before removing it, otherwise Firefox does not
                            // announce the newly focused button
                            getAddButtonRef(question.type).current?.focus()
                            removeBlock(index, removeFollowUps)
                            handleStopEditing()
                            saveChanges()
                          }}
                          onCopy={() => {
                            arrayHelpers.insert(index + 1 + followUpIndexes.length, copyQuestion(question))
                            saveChanges()
                          }}
                          isEditing={editingQuestionId === getQuestionId(question)}
                          isNew={newQuestionId === getQuestionId(question)}
                          onStopEditing={(isNew, change) => {
                            if (change) applyRemovedOptions(index, change)
                            handleStopEditing()
                            if (isNew) requestAnimationFrame(() => getAddButtonRef(question.type).current?.focus())
                          }}
                          onCancelEditing={cancelEditing}
                          onCancelledNewExited={() => {
                            // Move focus out of the closed dialog before removing its card, otherwise
                            // Firefox does not announce the newly focused button
                            getAddButtonRef(question.type).current?.focus()
                            arrayHelpers.remove(index)
                          }}
                          onStartEditing={() => setEditingQuestionId(getQuestionId(question))}
                          onPublicityToggle={makePublicityToggle(question)}
                          editorLevel={editorLevel}
                          flat={singleCard}
                        />
                      )}
                      {followUpIndexes.length > 0 && (
                        <FollowUpList count={followUpIndexes.length}>
                          {getFollowUpGroups(questions, index).map(group => {
                            const first = questions[group[0]]

                            return (
                              <FollowUpGroup
                                key={conditionKey(first.condition)}
                                condition={first.condition}
                                parent={question}
                                onAdd={event => openFollowUpMenu(event, question, first.condition.optionIds)}
                              >
                                {group.map(followUpIndex => {
                                  const followUp = questions[followUpIndex]
                                  const [canMoveUp, canMoveDown] = canMove(followUpIndex)

                                  return (
                                    <li key={getQuestionId(followUp)}>
                                      <QuestionCard
                                        name={`questions.${followUpIndex}`}
                                        parent={question}
                                        flat
                                        onMoveUp={() => {
                                          arrayHelpers.swap(followUpIndex - 1, followUpIndex)
                                          saveChanges()
                                        }}
                                        onMoveDown={() => {
                                          arrayHelpers.swap(followUpIndex + 1, followUpIndex)
                                          saveChanges()
                                        }}
                                        moveUpDisabled={!canMoveUp}
                                        moveDownDisabled={!canMoveDown}
                                        onRemove={() => {
                                          focusAddFollowUp(question)
                                          arrayHelpers.remove(followUpIndex)
                                          handleStopEditing()
                                          saveChanges()
                                        }}
                                        isEditing={editingQuestionId === getQuestionId(followUp)}
                                        isNew={newQuestionId === getQuestionId(followUp)}
                                        onStopEditing={(isNew, change) => {
                                          placeEditedFollowUp(followUpIndex, index, change)
                                          handleStopEditing()
                                          if (isNew) requestAnimationFrame(() => focusFollowUpAnchor(question))
                                          // Moved to another group, so its card and edit button were replaced
                                          else if (!sameFollowUpGroup(change.previous, change.question)) {
                                            requestAnimationFrame(() =>
                                              document
                                                .getElementById(`edit-follow-up-${getQuestionId(followUp)}`)
                                                ?.focus()
                                            )
                                          }
                                        }}
                                        onCancelEditing={cancelEditing}
                                        onCancelledNewExited={() => {
                                          focusFollowUpAnchor(question)
                                          arrayHelpers.remove(followUpIndex)
                                        }}
                                        onStartEditing={() => setEditingQuestionId(getQuestionId(followUp))}
                                        onPublicityToggle={makePublicityToggle(followUp)}
                                        editorLevel={editorLevel}
                                      />
                                    </li>
                                  )
                                })}
                              </FollowUpGroup>
                            )
                          })}
                        </FollowUpList>
                      )}
                    </Box>
                  )
                })}
              </Box>
            )}

            <TypeMenu
              id={typeMenuId}
              labelledBy={addButtonId}
              open={menuOpen}
              anchorEl={addButtonRef.current}
              onClose={() => setMenuOpen(false)}
              onChooseType={type => {
                // New programme questions start private, university question publicity isn't configurable
                const newQuestion = createQuestion({
                  type,
                  options:
                    { programme: { public: false }, university: { publicityConfigurable: false } }[editorLevel] ?? {},
                })
                arrayHelpers.push(newQuestion)
                startEditingNew(newQuestion)
              }}
              language={i18n.language}
            />

            {withFollowUps && (
              <TypeMenu
                id={followUpMenuId}
                labelledBy={followUpMenu?.anchorEl.id}
                open={Boolean(followUpMenu)}
                anchorEl={followUpMenu?.anchorEl}
                onClose={() => setFollowUpMenu(null)}
                onChooseType={type => {
                  const parentIndex = questions.findIndex(q => getQuestionId(q) === followUpMenu.parentId)
                  const followUp = createFollowUp(questions[parentIndex], type, followUpMenu.optionIds)
                  const next = [...questions]
                  next.splice(parentIndex + 1 + getFollowUpIndexes(questions, parentIndex).length, 0, followUp)
                  void questionsHelpers.setValue(sortFollowUps(next, parentIndex))
                  startEditingNew(followUp)
                }}
                language={i18n.language}
              />
            )}

            <Box
              sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                flexWrap: 'wrap',
                gap: 2,
                '& button': { width: { xs: '100%', sm: 'auto' } },
              }}
            >
              <NorButton
                data-testid="question-editor-add-question"
                id={addButtonId}
                aria-haspopup="true"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? typeMenuId : undefined}
                icon={<Add />}
                color="primary"
                onClick={() => {
                  setMenuOpen(true)
                  handleStopEditing()
                }}
                ref={addButtonRef}
              >
                {t('questionEditor:addQuestion')}
              </NorButton>
              <NorButton
                icon={<Add />}
                color="primary"
                onClick={() => {
                  const textContent = createQuestion({ type: 'TEXT' })
                  arrayHelpers.push(textContent)
                  startEditingNew(textContent)
                }}
                ref={textContentButtonRef}
              >
                {t('questionEditor:addTextualContent')}
              </NorButton>
              {actions && React.cloneElement(actions, { disabled: Boolean(editingQuestionId) })}
            </Box>
          </>
        )}
      />
    </Box>
  )

  return <Form>{singleCard ? <ContentCard>{content}</ContentCard> : content}</Form>
}

/** The form is filled from initialValues once, server data that changes later doesn't reset it */
const QuestionEditor = ({
  initialValues,
  questionsVersion,
  saveQuestions,
  copyFromCourseDialog,
  teacherQuestionIds,
  userCreated,
  curStartDate,
  actions,
  ...formProps
}) => {
  const saving = useQuestionSaving({ initialValues, questionsVersion, saveQuestions })

  return (
    <Formik
      innerRef={saving.formikRef}
      initialValues={initialValues}
      onSubmit={saving.request}
      validateOnChange={false}
    >
      {({ handleSubmit }) => (
        <QuestionEditorForm
          {...formProps}
          saveChanges={handleSubmit}
          actions={
            copyFromCourseDialog ? (
              <QuestionEditorActions
                onSubmit={handleSubmit}
                copyUniversityQuestionsButton={userCreated}
                deletableQuestionIds={teacherQuestionIds}
                curStartDate={curStartDate}
              />
            ) : (
              actions
            )
          }
        />
      )}
    </Formik>
  )
}

export default QuestionEditor
