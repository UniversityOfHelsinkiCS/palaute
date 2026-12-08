import { Box, Grid2 as Grid, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { LANGUAGES } from '../../util/common'
import FormikTextField from './FormikTextField'

type FormikLocalesFieldEditorProps = {
  name: string
  localesLabelString: string
  languages?: string[]
  multiline?: boolean
  showLanguageHeading?: boolean
  gutterBottom?: boolean
}

const FormikLocalesFieldEditor = ({
  name,
  localesLabelString,
  languages = LANGUAGES,
  multiline = false,
  showLanguageHeading = true,
  gutterBottom = true,
}: FormikLocalesFieldEditorProps) => {
  const { i18n } = useTranslation()

  return (
    <>
      {languages.map(language => {
        const t = i18n.getFixedT(language)

        return (
          // Multiline fields in a row stretch to the tallest one
          <Grid
            size={{ xs: 12, sm: 12, md: 4 }}
            key={language}
            sx={multiline ? { display: 'flex', flexDirection: 'column' } : undefined}
          >
            {showLanguageHeading && (
              <Box mb={2}>
                <Typography variant="h6" component="h2">
                  {language.toUpperCase()}
                </Typography>
              </Box>
            )}
            <Box mb={gutterBottom ? 2 : 0} sx={multiline ? { flexGrow: 1 } : undefined}>
              <FormikTextField
                data-testid={`formik-locales-field-${language}-${name}`}
                id={`locales-field-${language}-${name}`}
                name={`${name}.${language}`}
                label={t(localesLabelString)}
                fullWidth
                multiline={multiline}
                minRows={multiline ? 4 : undefined}
                maxRows={multiline ? 12 : undefined}
                sx={
                  multiline
                    ? { height: '100%', '& .MuiInputBase-root': { flexGrow: 1, alignItems: 'flex-start' } }
                    : undefined
                }
              />
            </Box>
          </Grid>
        )
      })}
    </>
  )
}

export default FormikLocalesFieldEditor
