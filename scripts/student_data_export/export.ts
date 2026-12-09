import { chromium } from '@playwright/test'
import { QueryTypes, Sequelize } from 'sequelize'

type Localized = Partial<Record<'fi' | 'sv' | 'en', string>> | null
type Answer = { questionId: number; data: string | string[] }
type QuestionRow = {
  id: number
  type: string
  data: { label?: Localized; options?: { id: string; label: Localized }[] }
}
type Section = { title: string; html: string }
type Row = Record<string, any>
type Value = string | number | null | undefined

const [studentNumber, backupDate, outFile] = process.argv.slice(2)
if (!studentNumber || !backupDate || !outFile) {
  process.stderr.write('Usage: export.ts <student number> <YYYYMMDD> <output pdf>\n')
  process.exit(1)
}

const LIKERT: Record<string, string> = {
  '0': 'en osaa sanoa',
  '1': '1 (täysin eri mieltä)',
  '2': '2 (osin eri mieltä)',
  '3': '3 (ei samaa eikä eri mieltä)',
  '4': '4 (osin samaa mieltä)',
  '5': '5 (täysin samaa mieltä)',
}
// Based on feedbackView:feedbackInfoContent, which students see in the app
const INTRO =
  'Vastauksia kurssipalautekyselyihin käytetään kurssien sisällön ja opetuksen kehittämiseen. Norpassa vastaukset näytetään aina nimettöminä, eikä niitä voi yhdistää yksittäisiin opiskelijoihin. Vastaukset näkevät kurssin opettajat ja kurssin järjestävän organisaation vastuuhenkilöt. Osa vastauksista voidaan näyttää myös kurssin muille opiskelijoille. Kirjautumistietoja käytetään siihen, että opiskelijalle näytetään oikeat palautekyselyt. Henkilö- ja kurssitiedot tulevat opintotietojärjestelmä Sisusta.'
const LANGUAGES: Record<string, string> = { fi: 'suomi', sv: 'ruotsi', en: 'englanti' }

const esc = (value: Value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const loc = (value: Localized | string | undefined) => {
  if (!value) return ''
  if (typeof value === 'string') return value
  return value.fi || value.en || value.sv || ''
}

const date = (value: Date | string | null) =>
  value ? new Date(value).toLocaleDateString('fi-FI', { timeZone: 'Europe/Helsinki' }) : ''

const dateTime = (value: Date | string | null) =>
  value
    ? new Date(value).toLocaleString('fi-FI', { timeZone: 'Europe/Helsinki', dateStyle: 'short', timeStyle: 'short' })
    : ''

const yesNo = (value: boolean) => (value ? 'Kyllä' : 'Ei')

const fields = (rows: [string, Value][]) =>
  `<dl>${rows
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`)
    .join('')}</dl>`

const text = (value: string) => `<p class="text">${esc(value)}</p>`

const courseTitle = (row: Row) => {
  const name = loc(row.course_name)
  const fbtName = loc(row.fbt_name)
  return `${row.course_code} ${name}${fbtName && fbtName !== name ? ` – ${fbtName}` : ''}`
}

const answerText = (answer: Answer, question: QuestionRow | undefined) => {
  const values = Array.isArray(answer.data) ? answer.data : [answer.data]
  if (!question) return values.join(', ')
  if (question.type === 'LIKERT') return values.map(v => LIKERT[v] ?? v).join(', ')
  if (question.type === 'SINGLE_CHOICE' || question.type === 'MULTIPLE_CHOICE') {
    const options = question.data.options ?? []
    return values.map(v => loc(options.find(o => o.id === v)?.label) || '(poistettu vaihtoehto)').join(', ')
  }
  return values.join(', ')
}

const answerList = (answers: Answer[], questions: Map<number, QuestionRow>) => {
  const given = (answers ?? []).filter(a =>
    Array.isArray(a.data) ? a.data.length > 0 : a.data !== '' && a.data != null
  )
  return `<dl>${given
    .map(a => {
      const question = questions.get(a.questionId)
      const label = question ? loc(question.data.label) : '(poistettu kysymys)'
      return `<dt>${esc(label)}</dt><dd class="text">${esc(answerText(a, question))}</dd>`
    })
    .join('')}</dl>`
}

const main = async () => {
  const sequelize = new Sequelize(process.env.DATABASE_URL ?? '', { logging: false })
  const query = async (sql: string, bind: unknown[]) =>
    (await sequelize.query(sql, { bind, type: QueryTypes.SELECT })) as Row[]

  const users = await query('SELECT * FROM users WHERE student_number = $1', [studentNumber])
  const [user] = users
  if (users.length !== 1 || !user) throw new Error(`Expected one user with that student number, found ${users.length}`)

  const enrolments = await query(
    `SELECT ufbt.*, fbt.name AS fbt_name, fbt.opens_at, fbt.closes_at, cu.course_code, cu.name AS course_name,
       cr.start_date, cr.end_date
     FROM user_feedback_targets ufbt
     JOIN feedback_targets fbt ON fbt.id = ufbt.feedback_target_id
     JOIN course_units cu ON cu.id = fbt.course_unit_id
     JOIN course_realisations cr ON cr.id = fbt.course_realisation_id
     WHERE ufbt.user_id = $1
     ORDER BY cr.start_date, cu.course_code`,
    [user.id]
  )
  const groups = await query('SELECT id, feedback_target_id, name FROM groups WHERE feedback_target_id = ANY($1)', [
    enrolments.map(e => e.feedback_target_id),
  ])
  const feedbacks = await query('SELECT * FROM feedbacks WHERE user_id = $1 ORDER BY created_at', [user.id])
  const continuous = await query('SELECT * FROM continuous_feedbacks WHERE user_id = $1 ORDER BY created_at', [user.id])
  const standalone = await query(
    `SELECT r.*, s.name AS survey_name FROM standalone_survey_responses r
     JOIN standalone_surveys s ON s.id = r.standalone_survey_id
     WHERE r.user_id = $1 ORDER BY r.created_at`,
    [user.id]
  )
  const norppa = await query('SELECT * FROM norppa_feedbacks WHERE user_id = $1 ORDER BY created_at', [user.id])

  const questionIds = [...feedbacks, ...standalone].flatMap(f => (f.data as Answer[]).map(a => a.questionId))
  const questions = new Map(
    (await query('SELECT id, type, data FROM questions WHERE id = ANY($1)', [questionIds])).map(q => [
      q.id as number,
      q as QuestionRow,
    ])
  )
  await sequelize.close()

  const enrolmentByFeedbackId = new Map(enrolments.filter(e => e.feedback_id).map(e => [e.feedback_id, e]))
  const enrolmentByTarget = new Map(enrolments.map(e => [e.feedback_target_id, e]))
  const sections: Section[] = []

  sections.push({
    title: 'Henkilötiedot',
    html: fields([
      ['Käyttäjätunnus', user.username],
      ['Etunimi', user.first_name],
      ['Sukunimi', user.last_name],
      ['Opiskelijanumero', user.student_number],
      ['Henkilö-ID', user.id],
      ['Sähköposti', user.email],
      ['Toissijainen sähköposti', user.secondary_email],
      ['Kieli', LANGUAGES[user.language] ?? user.language],
      ['Tutkinto-opinto-oikeus', user.degree_study_right === null ? null : yesNo(user.degree_study_right)],
      ['Antanut palautetta Norpasta', yesNo(user.norppa_feedback_given)],
      ['Viimeksi kirjautunut', dateTime(user.last_logged_in)],
    ]),
  })

  if (enrolments.length > 0) {
    sections.push({
      title: 'Kurssit',
      html: enrolments
        .map(e => {
          const groupNames = (e.group_ids ?? [])
            .map((id: string) =>
              loc(groups.find(g => g.id === id && g.feedback_target_id === e.feedback_target_id)?.name)
            )
            .filter(Boolean)
            .join(', ')
          return `<h3>${esc(courseTitle(e))}</h3>${fields([
            ['Kurssin ajankohta', `${date(e.start_date)}–${date(e.end_date)}`],
            ['Palauteaika', `${date(e.opens_at)}–${date(e.closes_at)}`],
            ['Ryhmät', groupNames],
            ['Ilmoitus palautteen avautumisesta lähetetty', yesNo(e.feedback_open_email_sent)],
            ['Ilmoittanut, ettei anna palautetta', e.not_giving_feedback ? 'Kyllä' : null],
          ])}`
        })
        .join(''),
    })
  }

  if (feedbacks.length > 0) {
    sections.push({
      title: 'Kurssipalautteet',
      html: feedbacks
        .map(f => {
          const enrolment = enrolmentByFeedbackId.get(f.id)
          return `<h3>${esc(enrolment ? courseTitle(enrolment) : '(kurssia ei löydy)')}</h3>${fields([
            ['Annettu', dateTime(f.created_at)],
            ['Muokattu', f.updated_at - f.created_at > 1000 ? dateTime(f.updated_at) : null],
            ['Tutkinto-opinto-oikeus', f.degree_study_right === null ? null : yesNo(f.degree_study_right)],
          ])}${answerList(f.data, questions)}`
        })
        .join(''),
    })
  }

  if (continuous.length > 0) {
    sections.push({
      title: 'Jatkuva palaute',
      html: continuous
        .map(c => {
          const enrolment = enrolmentByTarget.get(c.feedback_target_id)
          return `<h3>${esc(enrolment ? courseTitle(enrolment) : '(kurssia ei löydy)')}</h3>${fields([
            ['Annettu', dateTime(c.created_at)],
          ])}${text(c.data)}${c.response ? `<h4>Opettajan vastaus</h4>${text(c.response)}` : ''}`
        })
        .join(''),
    })
  }

  if (standalone.length > 0) {
    sections.push({
      title: 'Erilliskyselyt',
      html: standalone
        .map(
          r =>
            `<h3>${esc(loc(r.survey_name))}</h3>${fields([['Vastattu', dateTime(r.created_at)]])}${answerList(r.data, questions)}`
        )
        .join(''),
    })
  }

  if (norppa.length > 0) {
    sections.push({
      title: 'Palaute Norpasta',
      html: norppa
        .map(
          n =>
            `${fields([
              ['Annettu', dateTime(n.created_at)],
              ['Vastausta toivottu', yesNo(n.response_wanted)],
            ])}${text(typeof n.data === 'string' ? n.data : JSON.stringify(n.data))}`
        )
        .join('<hr>'),
    })
  }

  const asOf = `${Number(backupDate.slice(6, 8))}.${Number(backupDate.slice(4, 6))}.${backupDate.slice(0, 4)}`
  const html = `<!DOCTYPE html><html lang="fi"><head><meta charset="utf-8"><style>
    body { font-family: sans-serif; font-size: 10.5pt; line-height: 1.4; color: #111; }
    h1 { font-size: 17pt; margin: 0 0 4pt; }
    h2 { font-size: 13pt; margin: 22pt 0 8pt; border-bottom: 1px solid #999; padding-bottom: 2pt; }
    h3 { font-size: 11pt; margin: 14pt 0 4pt; break-after: avoid; }
    h4 { font-size: 10.5pt; margin: 8pt 0 2pt; }
    dl { display: grid; grid-template-columns: 38% 1fr; gap: 3pt 12pt; margin: 4pt 0; }
    dt { color: #444; }
    dd { margin: 0; }
    dt, dd { break-inside: avoid; }
    .text { white-space: pre-wrap; overflow-wrap: anywhere; }
    .meta { color: #444; margin: 0; }
    .intro { margin: 12pt 0 0; }
    hr { border: 0; border-top: 1px solid #ddd; margin: 10pt 0; }
  </style></head><body>
    <h1>Norppaan tallennetut tiedot</h1>
    <p class="meta">${esc(`${user.first_name ?? ''} ${user.last_name ?? ''}`.trim())}, ${esc(user.student_number)}</p>
    <p class="meta">Tiedot ${asOf} tilanteen mukaan</p>
    <p class="intro">${esc(INTRO)}</p>
    ${sections.map(s => `<h2>${esc(s.title)}</h2>${s.html}`).join('')}
  </body></html>`

  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.setContent(html)
  await page.pdf({ path: outFile, format: 'A4', margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' } })
  await browser.close()

  process.stdout.write(`Sections: ${sections.map(s => s.title).join(', ')}\n`)
}

main().catch(error => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
  process.exit(1)
})
