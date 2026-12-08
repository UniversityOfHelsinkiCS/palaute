import React from 'react'
import { useTranslation } from 'react-i18next'

import FormikCheckbox from '../../../../components/common/FormikCheckbox'

type ConsentCheckboxProps = {
  label: string
  testId: string
  handleChange: (field: string, value: boolean) => void
}

export const ConsentCheckbox = ({ label, testId, handleChange }: ConsentCheckboxProps) => {
  const { t } = useTranslation()

  return (
    <FormikCheckbox
      data-testid={testId}
      name="activateSubmit"
      label={label}
      onChange={({ target }: React.ChangeEvent<HTMLInputElement>) => {
        handleChange('activateSubmit', target.checked)
      }}
      ariaDescription={t('feedbackView:allowSubmitCheckboxAria')}
      sx={{ ml: 0 }}
    />
  )
}
