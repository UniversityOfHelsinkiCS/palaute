import _ from 'lodash'
import { Op } from 'sequelize'

import {
  Organisation,
  CourseUnit,
  CourseRealisation,
  FeedbackTarget,
  CourseUnitsOrganisation,
  CourseRealisationsOrganisation,
  Tag,
  CourseUnitsTag,
  CourseRealisationsTag,
} from '../../models'
import { SummaryData } from '../../models/summary'
import { ApplicationError } from '../../util/ApplicationError'
import { prefixTagId } from '../../util/common'
import {
  SUMMARY_EXCLUDED_ORG_IDS,
  SUMMARY_SKIP_ORG_IDS,
  UNIVERSITY_LEVEL_VIEWING_SPECIAL_GROUPS,
} from '../../util/config'
import { getDirectlyAccessibleOrganisationIds, getSummaryAccessibleOrganisationIds } from './access'
import {
  sumSummaryDatas,
  sumSummaries,
  getScopedSummary,
  orderByValidityInPeriod,
  orderByTeachingInPeriod,
  isTaughtInPeriod,
} from './utils'

/**
 * Wrap a function that requires organisation access check.
 */
const withOrganisationAccessCheck =
  <P, R>(asyncFunction: (params: P) => Promise<R>) =>
  async (
    params: P & {
      user: any
      organisationId: string
      accessibleOrganisationIds?: string[]
      universityWideAccess?: boolean
      hasDirectAccess?: boolean
    }
  ) => {
    const [organisationIds, directlyAccessibleOrganisationIds] = await Promise.all([
      getSummaryAccessibleOrganisationIds(params.user),
      getDirectlyAccessibleOrganisationIds(params.user),
    ])
    const userSpecialGroups = Object.keys(params.user.specialGroup)
    const universityWideAccess = UNIVERSITY_LEVEL_VIEWING_SPECIAL_GROUPS.some(group =>
      userSpecialGroups.includes(group)
    )

    if (!universityWideAccess && !organisationIds.includes(params.organisationId)) {
      throw ApplicationError.Forbidden(`User does not have access to organisation with id ${params.organisationId}`)
    }

    params.accessibleOrganisationIds = organisationIds
    params.universityWideAccess = universityWideAccess
    // The organisation may be accessible only as a navigational parent of an organisation the user
    // has access to. In that case its own contents should not be shown, only its child organisations.
    params.hasDirectAccess = universityWideAccess || directlyAccessibleOrganisationIds.includes(params.organisationId)

    return asyncFunction(params)
  }

/**
 * Get the course codes and course realisation ids that are under some tag of the organisation.
 * These are shown under their tag rows, so at organisation level we don't want to show them again.
 */
const getTaggedEntityIds = async (organisationId: string) => {
  const tags = await Tag.findAll({
    where: { organisationId },
    attributes: ['id'],
  })
  const tagIds = tags.map(tag => tag.id)

  if (tagIds.length === 0) {
    return { taggedCourseCodes: new Set<string>(), taggedCourseRealisationIds: new Set<string>() }
  }

  const [taggedCourseUnits, taggedCourseRealisations] = await Promise.all([
    CourseUnitsTag.findAll({
      attributes: ['courseCode'],
      where: { tagId: tagIds },
    }),
    CourseRealisationsTag.findAll({
      attributes: ['courseRealisationId'],
      where: { tagId: tagIds },
    }),
  ])

  return {
    taggedCourseCodes: new Set(taggedCourseUnits.map(cut => cut.courseCode)),
    taggedCourseRealisationIds: new Set(taggedCourseRealisations.map(crt => crt.courseRealisationId)),
  }
}

/**
 * Get the course codes and course realisation ids of a single tag. A course realisation belongs to
 * a tag either directly or through the course code of its course unit.
 */
const getTagEntityIds = async (tagId: string) => {
  const [taggedCourseUnits, taggedCourseRealisations] = await Promise.all([
    CourseUnitsTag.findAll({
      attributes: ['courseCode'],
      where: { tagId },
    }),
    CourseRealisationsTag.findAll({
      attributes: ['courseRealisationId'],
      where: { tagId },
    }),
  ])

  return {
    taggedCourseCodes: new Set(taggedCourseUnits.map(cut => cut.courseCode)),
    taggedCourseRealisationIds: new Set(taggedCourseRealisations.map(crt => crt.courseRealisationId)),
  }
}

type GetOrganisationCourseUnitGroupIdsParams = {
  organisationId: string
  tagId?: string
}

/**
 * Get the group ids of all course units of the organisation, without the validity period and
 * summary conditions of getCourseUnitSummaries. These course units are the organisation's own,
 * so their course realisations must not be shown as partial rows even when the course unit itself
 * is left out of the listing.
 * With a tag, only the tagged course units are returned. So if a course realisation is tagged directly
 * but its course unit is not, it is shown under the tag as a partial row.
 */
const getOrganisationCourseUnitGroupIds = async ({
  organisationId,
  tagId,
}: GetOrganisationCourseUnitGroupIdsParams) => {
  const courseUnits = await CourseUnit.findAll({
    attributes: ['groupId'],
    include: [
      {
        model: CourseUnitsOrganisation,
        as: 'courseUnitsOrganisations',
        attributes: [],
        where: { organisationId },
        required: true,
      },
      ...(tagId
        ? [
            {
              model: CourseUnitsTag,
              as: 'courseUnitsTags',
              attributes: [],
              where: { tagId },
              required: true,
            },
          ]
        : []),
    ],
  })

  return new Set(courseUnits.map(cu => cu.groupId))
}

type GetCourseUnitSummariesParams = {
  organisationId: string
  startDate: string
  endDate: string
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

/**
 * Get the course unit groups of the organisation, each with the course unit shown for the period.
 * Tag scoping is not done here but by the caller, by the course code.
 */
const getCourseUnitSummaries = async ({
  organisationId,
  startDate,
  endDate,
  extraOrgId,
  extraOrgMode,
}: GetCourseUnitSummariesParams) => {
  const scopedSummary = getScopedSummary({ startDate, endDate, extraOrgId, extraOrgMode })

  const courseUnits = await CourseUnit.findAll({
    attributes: ['id', 'name', 'groupId', 'courseCode', 'validityPeriod'],
    where: {
      validityPeriod: {
        startDate: {
          [Op.lt]: new Date(),
        },
      },
    },
    include: [
      {
        model: CourseUnitsOrganisation,
        as: 'courseUnitsOrganisations',
        attributes: [],
        where: { organisationId },
        required: true,
      },
      {
        model: scopedSummary,
        as: 'groupSummaries',
        required: true,
      },
      // A course unit has a summary of its own in the period only if it was taught in the period
      {
        model: scopedSummary,
        as: 'summaries',
        attributes: ['id'],
        where: { entityType: 'courseUnit' },
        required: false,
      },
    ],
  })

  const groupedCourseUnits = _.groupBy(courseUnits, cu => cu.groupId)
  const aggregatedCourseUnits = Object.values(groupedCourseUnits).map(courseUnits => {
    // Each of courseUnits has the same groupId and so the same groupSummaries, so the summary is the same
    // whichever one is picked. The one taught in the period is picked to show its name and course code.
    const [cu] = orderByTeachingInPeriod(courseUnits, isTaughtInPeriod, { startDate, endDate })

    cu.summary = sumSummaries(cu.groupSummaries)
    delete cu.dataValues.groupSummaries
    delete cu.dataValues.summaries

    return cu.toJSON()
  })

  return _.orderBy(aggregatedCourseUnits, cu => cu.courseCode)
}

type GetCourseRealisationSummariesParams = {
  organisationId: string
  startDate: string
  endDate: string
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

/**
 * Get all course realisations of the organisation. Tag scoping is not done here but by the caller,
 * because a course realisation belongs to a tag also through the course code of its course unit.
 */
const getCourseRealisationSummaries = async ({
  organisationId,
  startDate,
  endDate,
  extraOrgId,
  extraOrgMode,
}: GetCourseRealisationSummariesParams) => {
  const scopedSummary = getScopedSummary({ startDate, endDate, extraOrgId, extraOrgMode })

  const courseRealisations = await CourseRealisation.findAll({
    attributes: ['id'],
    include: [
      {
        model: CourseRealisationsOrganisation,
        as: 'courseRealisationsOrganisations',
        attributes: [],
        where: { organisationId },
        required: true,
      },
      {
        model: scopedSummary,
        as: 'summary',
        required: true,
      },
      {
        model: FeedbackTarget,
        as: 'feedbackTargets',
        attributes: ['id'],
        required: true,
        include: [
          {
            model: CourseUnit,
            as: 'courseUnit',
            attributes: ['name', 'id', 'courseCode', 'groupId', 'validityPeriod'],
            required: true,
          },
        ],
      },
    ],
    // logging: true,
  })

  return courseRealisations
}

type GetOrganisationSummaryParams = {
  organisationId: string
  startDate: string
  endDate: string
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

const getOrganisationSummary = async ({
  organisationId,
  startDate,
  endDate,
  extraOrgId,
  extraOrgMode,
}: GetOrganisationSummaryParams) => {
  const scopedSummary = getScopedSummary({ startDate, endDate, extraOrgId, extraOrgMode })

  const rootOrganisation = await Organisation.findByPk(organisationId, {
    attributes: ['name', 'id', 'code'],
    include: {
      model: scopedSummary,
      as: 'summaries',
      required: true,
    },
  })

  if (!rootOrganisation) {
    return null
  }

  // The organisation may have multiple summaries if the time range is larger.
  // Merge them together.
  rootOrganisation.summary = sumSummaries(rootOrganisation.summaries)
  delete rootOrganisation.dataValues.summaries

  const organisation = rootOrganisation.toJSON()

  return organisation
}

type GetChildOrganisationsParams = {
  organisationId: string
  startDate: string
  endDate: string
  organisationIds: string[]
  universityWideAccess: boolean
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

const getChildOrganisations = async ({
  organisationId,
  startDate,
  endDate,
  organisationIds,
  universityWideAccess,
  extraOrgId,
  extraOrgMode,
}: GetChildOrganisationsParams) => {
  const scopedSummary = getScopedSummary({ startDate, endDate, extraOrgId, extraOrgMode })

  const rootOrganisation = await Organisation.findByPk(organisationId, {
    attributes: ['name', 'id', 'code'],
    include: [
      {
        model: scopedSummary,
        as: 'summaries',
        required: false,
      },
      {
        model: Organisation,
        as: 'childOrganisations',
        attributes: ['name', 'id', 'code'],
        include: [
          {
            model: scopedSummary,
            as: 'summaries',
            required: false,
          },
        ],
        where: {
          id: {
            // If user has university wide access, we don't need to filter by organisationIds
            ...(universityWideAccess ? {} : { [Op.in]: organisationIds }),
            [Op.notIn]: SUMMARY_EXCLUDED_ORG_IDS,
          },
        },
        required: false,
        order: [['code', 'ASC']],
      },
    ],
  })

  return rootOrganisation
}

type GetOrganisationSummaryWithChildOrganisationsParams = {
  organisationId: string
  startDate: string
  endDate: string
  universityWideAccess: boolean
  accessibleOrganisationIds: string[]
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

const getOrganisationSummaryWithChildOrganisations = async ({
  organisationId,
  startDate,
  endDate,
  universityWideAccess,
  accessibleOrganisationIds,
  extraOrgId,
  extraOrgMode,
}: GetOrganisationSummaryWithChildOrganisationsParams) => {
  // Get the main organisation and its children
  const rootOrganisation = await getChildOrganisations({
    organisationId,
    startDate,
    endDate,
    organisationIds: accessibleOrganisationIds,
    universityWideAccess,
    extraOrgId,
    extraOrgMode,
  })

  // Not found? Stop here.
  if (!rootOrganisation) {
    return null
  }

  let childOrganisations = rootOrganisation.childOrganisations ?? []

  // Skip some (configured) child organisations and get their children instead. Add them to the root organisations children.
  for (const organisationToSkip of childOrganisations.filter(org => SUMMARY_SKIP_ORG_IDS.includes(org.id))) {
    const newRootOrganisation = await getChildOrganisations({
      organisationId: organisationToSkip.id,
      startDate,
      endDate,
      organisationIds: accessibleOrganisationIds,
      universityWideAccess,
    })

    const newChildOrganisations = newRootOrganisation?.childOrganisations ?? []

    for (const org of newChildOrganisations) {
      childOrganisations.push(org)
    }

    childOrganisations = childOrganisations.filter(org => org.id !== organisationToSkip.id)
  }

  // Each organisation may have multiple summaries if the time range is larger.
  // Merge them together.
  const summary = sumSummaries(rootOrganisation.summaries)
  rootOrganisation.summary = summary
  delete rootOrganisation.dataValues.summaries
  for (const org of childOrganisations) {
    org.summary = sumSummaries(org.summaries)
    delete org.summaries
  }

  const organisation = rootOrganisation.toJSON()
  organisation.childOrganisations = childOrganisations.map(org => org.toJSON())

  return organisation
}

type GetOrganisationSummaryWithCourseUnitsParams = {
  organisationId: string
  startDate: string
  endDate: string
  tagId?: string
  excludeTagged?: boolean
  hasDirectAccess?: boolean
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

const getOrganisationSummaryWithCourseUnits = async ({
  organisationId,
  startDate,
  endDate,
  tagId,
  excludeTagged,
  hasDirectAccess,
  extraOrgId,
  extraOrgMode,
}: GetOrganisationSummaryWithCourseUnitsParams) => {
  // The user may only be able to see this organisation as a parent of an organisation they
  // have access to. Its own course units should not be shown.
  if (!hasDirectAccess) {
    const organisation = await getOrganisationSummary({ organisationId, startDate, endDate, extraOrgId, extraOrgMode })

    if (!organisation) {
      return null
    }

    organisation.courseUnits = []

    return organisation
  }

  // When a tag is selected, we need its entities to scope the course realisations to it.
  // Otherwise we need the entities of all tags, to leave them out of the organisation level listing.
  const getRelevantTagEntityIds = () => {
    if (tagId) return getTagEntityIds(tagId)
    if (excludeTagged) return getTaggedEntityIds(organisationId)

    return Promise.resolve({ taggedCourseCodes: new Set<string>(), taggedCourseRealisationIds: new Set<string>() })
  }

  const [organisation, allCourseUnits, allCourseRealisations, taggedEntityIds, organisationCourseUnitGroupIds] =
    await Promise.all([
      getOrganisationSummary({ organisationId, startDate, endDate, extraOrgId, extraOrgMode }),
      getCourseUnitSummaries({ organisationId, startDate, endDate, extraOrgId, extraOrgMode }),
      getCourseRealisationSummaries({ organisationId, startDate, endDate, extraOrgId, extraOrgMode }),
      getRelevantTagEntityIds(),
      getOrganisationCourseUnitGroupIds({ organisationId, tagId }),
    ])

  if (!organisation) {
    return null
  }

  const courseCodeOf = (cur: (typeof allCourseRealisations)[number]) =>
    cur.feedbackTargets?.[0]?.courseUnit?.courseCode ?? ''

  // Scope both to the tag row being expanded, or, at organisation level, leave out everything that
  // belongs to some tag of the organisation, since it is listed under that tag row instead.
  // Course realisations are never rows of their own here, but they are the source of the partial
  // course unit rows below, so they need the same scoping. A course realisation belongs to a tag
  // either directly or through the course code of its course unit.
  // A course unit group is under a tag if the code of the course unit shown for the period is.
  const courseUnits = allCourseUnits.filter(cu =>
    tagId ? taggedEntityIds.taggedCourseCodes.has(cu.courseCode) : !taggedEntityIds.taggedCourseCodes.has(cu.courseCode)
  )
  const courseRealisations = allCourseRealisations.filter(cur =>
    tagId
      ? taggedEntityIds.taggedCourseRealisationIds.has(cur.id) ||
        taggedEntityIds.taggedCourseCodes.has(courseCodeOf(cur))
      : !taggedEntityIds.taggedCourseRealisationIds.has(cur.id) &&
        !taggedEntityIds.taggedCourseCodes.has(courseCodeOf(cur))
  )

  // Mangeling to do: we dont want to show individual CURs under organisation.
  // Instead, construct partial CUs from them.
  // Only course realisations whose course unit is not the organisation's own are partial: the
  // organisation is then just partially responsible for the course. If the course unit does belong
  // to the organisation but is left out of the listing (its validity period has not started, or it
  // has no summary in the range), its realisations are not shown as a partial row.
  const partialCourseRealisations = courseRealisations.filter(cur => {
    const groupId = cur.feedbackTargets?.[0].courseUnit?.groupId

    if (organisationCourseUnitGroupIds.has(groupId)) {
      return false
    }

    return !courseUnits.some(cu => cu.groupId === groupId)
  })

  // Group course realisations by associated course unit group id
  const groupedPartialCourseUnits = _.groupBy(
    partialCourseRealisations,
    cur => cur.feedbackTargets?.[0].courseUnit?.groupId
  )
  // Now aggregate course units
  const partialCourseUnits = Object.entries(groupedPartialCourseUnits)
    .map(([, courseRealisations]) => {
      const [courseUnit] = orderByValidityInPeriod(
        courseRealisations
          .map(cur => cur.feedbackTargets?.[0]?.courseUnit)
          .filter((cu): cu is CourseUnit => Boolean(cu)),
        { startDate, endDate }
      )

      if (!courseUnit) {
        return null
      }

      const summaryData = sumSummaryDatas(
        courseRealisations.map(cur => cur.summary?.data).filter((s): s is SummaryData => Boolean(s))
      )

      return {
        id: courseUnit.id,
        name: courseUnit.name,
        courseCode: courseUnit.courseCode,
        summary: {
          data: summaryData,
        },
        partial: true,
      }
    })
    .filter(Boolean)

  organisation.courseUnits = partialCourseUnits.concat(courseUnits as any[]) as any[]

  return organisation
}

type GetOrganisationSummaryWithTagsParams = {
  organisationId: string
  startDate: string
  endDate: string
  hasDirectAccess?: boolean
  extraOrgId?: string
  extraOrgMode?: 'include' | 'exclude' | 'only'
}

const getOrganisationSummaryWithTags = async ({
  organisationId,
  startDate,
  endDate,
  hasDirectAccess,
  extraOrgId,
  extraOrgMode,
}: GetOrganisationSummaryWithTagsParams) => {
  const scopedSummary = getScopedSummary({ startDate, endDate, extraOrgId, extraOrgMode })
  const organisation = await getOrganisationSummary({ organisationId, startDate, endDate, extraOrgId, extraOrgMode })

  if (!organisation) {
    return null
  }

  // Same as with course units: the tags of an organisation the user can only navigate through
  // are not theirs to see, and expanding a tag row would list its course units.
  if (!hasDirectAccess) {
    organisation.tags = []

    return organisation
  }

  const tags = await Tag.findAll({
    where: {
      organisationId,
    },
    attributes: ['id', 'name'],
  })

  const tagEntityIds = tags.map(tag => prefixTagId(tag.id))
  const summaries = await scopedSummary.findAll({
    where: {
      entityId: tagEntityIds,
    },
  })

  organisation.tags = tags.map(tag => {
    const tagSummaries = summaries.filter(s => s.entityId === prefixTagId(tag.id))
    tag.summary = sumSummaries(tagSummaries)
    return tag.toJSON()
  })

  return organisation
}

const checkedGetOrganisationSummary = withOrganisationAccessCheck(getOrganisationSummary)
const checkedGetOrganisationSummaryWithChildOrganisations = withOrganisationAccessCheck(
  getOrganisationSummaryWithChildOrganisations
)
const checkedGetOrganisationSummaryWithCourseUnits = withOrganisationAccessCheck(getOrganisationSummaryWithCourseUnits)
const checkedGetOrganisationSummaryWithTags = withOrganisationAccessCheck(getOrganisationSummaryWithTags)

export {
  checkedGetOrganisationSummary as getOrganisationSummary,
  checkedGetOrganisationSummaryWithChildOrganisations as getOrganisationSummaryWithChildOrganisations,
  checkedGetOrganisationSummaryWithCourseUnits as getOrganisationSummaryWithCourseUnits,
  checkedGetOrganisationSummaryWithTags as getOrganisationSummaryWithTags,
}
