import { Box, Divider, Grid, Link, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'

import useGuideLink from '../hooks/useGuideLink'
import { inProduction, inStaging } from '../util/common'
import ExternalLink from './common/ExternalLink'
import { PageAligned } from './common/PageLayout'

const Footer = ({ user }) => {
  const { t } = useTranslation()
  const guide = useGuideLink()
  return (
    <Box marginTop="auto" pt="1rem">
      <Divider />
      <PageAligned width="wide" component="footer">
        {!inProduction && (
          <Box my={2}>
            <Box>
              <Typography>{inStaging ? 'STAGING' : 'DEVELOPMENT'}</Typography>
            </Box>
          </Box>
        )}
        <Box my="2rem" display="flex" justifyContent="space-between" alignItems="center">
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography>
                {t('footer:contactSupport')}:{' '}
                <Link href={`mailto:${t('links:supportEmail')}`} underline="hover">
                  {t('links:supportEmail')}
                </Link>
              </Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <Grid container spacing={2} justifyContent="flex-end">
                <Grid item xs={12} md="auto">
                  <ExternalLink href={t('links:accessibility')}>{t('footer:accessibilityDocument')}</ExternalLink>
                </Grid>
                <Grid item xs={12} md="auto">
                  <Typography>
                    <ExternalLink href={t('links:dataProtection')}>
                      {t('feedbackView:dataProtectionNotice')}
                    </ExternalLink>
                  </Typography>
                </Grid>
                {guide && (guide.inApp || user?.isEmployee) && (
                  <Grid item xs={12} md="auto">
                    <Typography>
                      {guide.inApp ? (
                        <Link component={RouterLink} to={guide.href} underline="always">
                          {t('footer:wikiLink')}
                        </Link>
                      ) : (
                        <ExternalLink href={guide.href}>{t('footer:wikiLink')}</ExternalLink>
                      )}
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </Grid>
          </Grid>
        </Box>
      </PageAligned>
    </Box>
  )
}

export default Footer
