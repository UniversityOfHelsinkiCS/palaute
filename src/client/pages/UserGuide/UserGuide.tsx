import { Box, GlobalStyles } from '@mui/material'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'

import type { GuidePage } from './content'

import { LoadingProgress } from '../../components/common/LoadingProgress'
import { TEXT_MEASURE } from '../../components/common/PageLayout'
import Title from '../../components/common/Title'
import useAuthorizedUser from '../../hooks/useAuthorizedUser'
import { BELOW_HEADER } from '../../hooks/useHeaderHeight'
import apiClient from '../../util/apiClient'
import canSeeUserGuide from './canSeeUserGuide'
import { getGuideHome, getGuidePages } from './content'
import GroupLanding from './GroupLanding'
import GuideHome from './GuideHome'
import GuideMarkdown from './GuideMarkdown'
import GuideMenu from './GuideMenu'
import { PageContentsAside } from './PageContents'
import PageNavigation from './PageNavigation'
import SearchResults from './SearchResults'
import useScrollToSection from './useScrollToSection'

type GuideLayoutProps = {
  pages: GuidePage[]
  home: GuidePage
  // Without a page, the guide's home or the search's results
  page?: GuidePage
  // Empty when not searching
  query: string
  canEdit: boolean
}

const GuideLayout = ({ pages, home, page, query, canEdit }: GuideLayoutProps) => {
  const { t } = useTranslation()
  const articleRef = useRef<HTMLElement>(null)
  useScrollToSection(articleRef)

  useEffect(() => {
    // TODO: Uncomment when the guide is opened to everyone, so that admins aren't counted
    // if (canEdit) return
    apiClient.post('/user-guide/opened').catch(() => {})
  }, [])

  // Previous and next stay within the page's group; landing pages and pages outside the groups have neither
  const siblings =
    page?.group && !page.isLanding ? pages.filter(other => other.group === page.group && !other.isLanding) : []
  const index = page ? siblings.indexOf(page) : -1

  let title = t('userGuide:title')
  if (page) title = `${page.title} – ${title}`
  else if (query) title = `${t('userGuide:searchResults')} – ${title}`

  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 2, md: 6 },
        // The text's column is only as wide as its lines, so that the page's contents stay next to it
        gridTemplateColumns: { xs: '1fr', md: '16rem minmax(0, 1fr)', lg: `16rem minmax(0, ${TEXT_MEASURE}) 14rem` },
        justifyContent: { lg: 'center' },
        alignItems: 'start',
      }}
    >
      {/* :root outranks the NavBar's html rule for the header alone, whichever is inserted last */}
      <GlobalStyles styles={{ ':root': { scrollPaddingTop: BELOW_HEADER } }} />
      <Title>{title}</Title>
      <GuideMenu pages={pages} current={page} query={query} />
      {page && !page.isLanding && (
        <>
          <Box sx={{ maxWidth: TEXT_MEASURE, minWidth: 0 }}>
            <Box component="article" ref={articleRef}>
              <GuideMarkdown page={page} editUrl={canEdit ? page.editUrl : undefined} />
            </Box>
            {index >= 0 && <PageNavigation previous={siblings[index - 1]} next={siblings[index + 1]} />}
          </Box>
          <PageContentsAside page={page} />
        </>
      )}
      {page?.isLanding && (
        <Box sx={{ minWidth: 0, gridColumn: { lg: '2 / 4' } }}>
          <Box component="article" ref={articleRef}>
            <GroupLanding
              landing={page}
              pages={pages.filter(other => other.group === page.group && !other.isLanding)}
              editUrl={canEdit ? page.editUrl : undefined}
            />
          </Box>
        </Box>
      )}
      {!page && query && (
        <Box ref={articleRef} sx={{ maxWidth: TEXT_MEASURE, minWidth: 0 }}>
          <SearchResults pages={pages} query={query} />
        </Box>
      )}
      {!page && !query && (
        <Box sx={{ minWidth: 0, gridColumn: { lg: '2 / 4' } }}>
          <Box component="article" ref={articleRef}>
            <GuideHome pages={pages} home={home} editUrl={canEdit ? home.editUrl : undefined} />
          </Box>
        </Box>
      )}
    </Box>
  )
}

const UserGuide = () => {
  const { i18n } = useTranslation()
  const { authorizedUser, isLoading } = useAuthorizedUser()
  const { slug } = useParams()
  const [searchParams] = useSearchParams()

  if (isLoading) return <LoadingProgress />
  if (!canSeeUserGuide(authorizedUser)) return <Navigate to="/" replace />

  const pages = getGuidePages(i18n.language)
  const page = slug ? pages.find(candidate => candidate.slug === slug) : undefined
  if (slug && !page) return <Navigate to="/guide" replace />

  return (
    <GuideLayout
      pages={pages}
      home={getGuideHome(i18n.language)}
      page={page}
      query={page ? '' : (searchParams.get('q')?.trim() ?? '')}
      canEdit={authorizedUser?.isAdmin === true}
    />
  )
}

export default UserGuide
