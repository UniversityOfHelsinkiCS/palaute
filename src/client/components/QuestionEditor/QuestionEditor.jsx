import { Add } from '@mui/icons-material'
import { Menu, MenuItem, Box } from '@mui/material'
import { FieldArray, Form, Formik, useField } from 'formik'
import React, { useState, useRef, useId, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { focusIndicatorStyle } from '../../util/accessibility'
import { NorButton } from '../common/NorButton'
import GroupingQuestionSettings from './GroupingQuestionSettings'
import QuestionCard from './QuestionCard'
import QuestionEditorActions from './QuestionEditorActions'
import useQuestionSaving from './useQuestionSaving'
import { createQuestion, getQuestionId, copyQuestion, questionCanMoveUp, questionCanMoveDown } from './utils'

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
  renderEmptyState,
}) => {
  const addButtonRef = useRef()
  const textContentButtonRef = useRef()
  const addGroupingQuestionButtonRef = useRef(null)
  const { t, i18n } = useTranslation()
  const [questionsField, , questionsHelpers] = useField('questions')
  const [groupingQuestionField, , groupingQuestionHelpers] = useField('groupingQuestion')
  const [menuOpen, setMenuOpen] = useState(false)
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

  // Removing the last question remounts the add buttons in the empty state, so focus them again after it
  const refocusTypeRef = useRef(null)
  const focusAddButtonBeforeRemove = type => {
    getAddButtonRef(type).current?.focus()
    refocusTypeRef.current = type
  }
  useEffect(() => {
    if (!refocusTypeRef.current) return
    getAddButtonRef(refocusTypeRef.current).current?.focus()
    refocusTypeRef.current = null
  })

  const makePublicityToggle = question => isPublic => handlePublicityToggle(question, isPublic)

  const isGroupingQuestion = question => question.secondaryType === 'GROUPING'

  const groupingQuestion = movableGroupingQuestion
    ? questionsField.value.find(isGroupingQuestion)
    : groupingQuestionField.value

  const addGroupingQuestion = question =>
    movableGroupingQuestion
      ? questionsHelpers.setValue([question, ...questionsField.value])
      : groupingQuestionHelpers.setValue(question)

  const removeGroupingQuestion = () =>
    movableGroupingQuestion
      ? questionsHelpers.setValue(questionsField.value.filter(q => !isGroupingQuestion(q)))
      : groupingQuestionHelpers.setValue(null)

  const renderGroupingQuestionSettings = cardProps => (
    <GroupingQuestionSettings
      groups={groups}
      groupingQuestion={groupingQuestion}
      addButtonRef={addGroupingQuestionButtonRef}
      onAddQuestion={question => {
        addGroupingQuestion(question)
        startEditingNew(question)
      }}
      onRemove={() => {
        removeGroupingQuestion()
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
      onStopEditing={handleStopEditing}
      {...cardProps}
    />
  )

  const addButtons = (
    <>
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
          questionsHelpers.setValue([...questionsField.value, textContent])
          startEditingNew(textContent)
        }}
        ref={textContentButtonRef}
      >
        {t('questionEditor:addTextualContent')}
      </NorButton>
    </>
  )

  const showEmptyState = renderEmptyState && questionsField.value.length === 0

  return (
    <Form>
      <Box display="flex" flexDirection="column" gap="1.5rem">
        {!showEmptyState &&
          groupingQuestionSettings &&
          !(movableGroupingQuestion && groupingQuestion) &&
          renderGroupingQuestionSettings({ name: 'groupingQuestion' })}
        <FieldArray
          name="questions"
          render={arrayHelpers => (
            <>
              {questionsField.value.length > 0 && (
                <Box
                  component="ul"
                  role="list"
                  sx={{
                    listStyle: 'none',
                    p: 0,
                    m: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.5rem',
                  }}
                >
                  {questionsField.value.map((question, index) => {
                    const listCardProps = {
                      name: `questions.${index}`,
                      onMoveUp: () => {
                        arrayHelpers.swap(index - 1, index)
                        saveChanges()
                      },
                      onMoveDown: () => {
                        arrayHelpers.swap(index + 1, index)
                        saveChanges()
                      },
                      moveUpDisabled: !questionCanMoveUp(questionsField.value, index),
                      moveDownDisabled: !questionCanMoveDown(questionsField.value, index),
                    }

                    const isMovableGroupingQuestion = movableGroupingQuestion && isGroupingQuestion(question)

                    return (
                      <Box component="li" key={getQuestionId(question)}>
                        {isMovableGroupingQuestion ? (
                          renderGroupingQuestionSettings(listCardProps)
                        ) : (
                          <QuestionCard
                            {...listCardProps}
                            onRemove={() => {
                              // Move focus out of the card before removing it, otherwise Firefox does not
                              // announce the newly focused button
                              focusAddButtonBeforeRemove(question.type)
                              arrayHelpers.remove(index)
                              handleStopEditing()
                              saveChanges()
                            }}
                            onCopy={() => {
                              arrayHelpers.insert(index + 1, copyQuestion(question))
                              saveChanges()
                            }}
                            isEditing={editingQuestionId === getQuestionId(question)}
                            isNew={newQuestionId === getQuestionId(question)}
                            onStopEditing={isNew => {
                              handleStopEditing()
                              if (isNew) requestAnimationFrame(() => getAddButtonRef(question.type).current?.focus())
                            }}
                            onCancelEditing={cancelEditing}
                            onCancelledNewExited={() => {
                              // Move focus out of the closed dialog before removing its card, otherwise
                              // Firefox does not announce the newly focused button
                              focusAddButtonBeforeRemove(question.type)
                              arrayHelpers.remove(index)
                            }}
                            onStartEditing={() => setEditingQuestionId(getQuestionId(question))}
                            onPublicityToggle={makePublicityToggle(question)}
                            editorLevel={editorLevel}
                          />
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

              {showEmptyState ? (
                renderEmptyState(addButtons)
              ) : (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    flexWrap: 'wrap',
                    gap: 2,
                    '& button': { width: { xs: '100%', sm: 'auto' } },
                  }}
                >
                  {addButtons}
                  {actions && React.cloneElement(actions, { disabled: Boolean(editingQuestionId) })}
                </Box>
              )}
            </>
          )}
        />
      </Box>
    </Form>
  )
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
            copyFromCourseDialog && (
              <QuestionEditorActions
                onSubmit={handleSubmit}
                copyUniversityQuestionsButton={userCreated}
                deletableQuestionIds={teacherQuestionIds}
                curStartDate={curStartDate}
              />
            )
          }
        />
      )}
    </Formik>
  )
}

export default QuestionEditor
