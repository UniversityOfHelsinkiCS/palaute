# Standalone surveys

Surveys not tied to a course, as an alternative to E-lomake. Respondents get a secret link from outside Norppa and log in with Shibboleth.

## Behaviour

- Admins create and delete surveys (not once answered) and pick the responsible persons (at least one). Duplicating copies the name, the description, the responsible persons and the questions (open ones become private); dates start empty. Responsible persons edit the survey, see all results and hide open answers. Their surveys are listed in Kyselyni.
- The link is `/survey/<token>/<slug>`. The token never changes; the slug comes from the Finnish name and is cosmetic, so a wrong one redirects.
- Anyone who can log in with Shibboleth can answer. Users without Sisu data get a Norppa user on first login.
- Answering is open between `opens_at` and `closes_at`. Once `opens_at` has passed, only admins can change it or the questions; responsible persons can still change question visibility.
- One answer per person, editable or removable while open. `user_id` is stored only to enforce this and is never exposed.
- Questions are `PUBLIC` or `PRIVATE`. Respondents see public results after answering, and anyone with the link sees them once the survey has closed. Open answers can be made public only after closing, enforced on the server. No minimum answer count, no emails.
- One optional grouping question, with options written by the managers instead of Sisu groups. Results can be filtered by it; the server filters before shuffling, so a response's answers still can't be linked.
- A choice or Likert question can have follow-up questions, one level deep, shown when the answer includes any of the chosen options or values. Respondents see them as ordinary questions, and answers to hidden ones are dropped. The editor groups a question's follow-ups by condition, in the order of its options. A follow-up can be public only if its parent is. Results show follow-ups under a heading naming who was shown them, counted from the parent's answers.
- When the Questions tab opens on a survey with no questions and its user manages another survey with questions, a start screen asks whether to start from scratch or copy all questions of such a survey. Open questions become private, others keep their visibility.

## Code

- Server: `src/server/routes/standaloneSurveys/`, `src/server/services/standaloneSurveys/`
- Client: `src/client/pages/StandaloneSurvey/` and the admin tab `src/client/pages/Admin/tabs/StandaloneSurveys/`
- Migration `20261103_00_create_standalone_surveys.js`, e2e `e2e/specs/standaloneSurvey.spec.ts`

Respondent routes (`/answer/:token/...`) never return user ids or anything identifying an answer. Management routes (`/:id/...`) go through `assertCanManage`.

Questions are rows in the shared `questions` table, linked through `standalone_survey_questions`. A follow-up's `questions.condition` is `{ questionId, optionIds }`, and it comes right after its parent (`validateConditions`). Which questions are shown is decided by `getVisibleQuestionIds` in `src/common/questionConditions.ts`, shared by the server, the form and the results. Course surveys reject conditions for now. Removing a question leaves its `questions` row, since answers refer to it. `standalone_survey_responses.data` has the same shape as `feedbacks.data`. A hidden open answer stays hidden when its respondent re-saves the same text.

## Shared with course feedback

Many components and server utils were made to work without a feedback target, e.g. `FormContainer`, `QuestionEditor`, `OrderedQuestionResults`, `useOpenAnswerActions`, `validateAnswers` and `shuffleFeedbacks`. Changes to them affect both.

`TranslationContextProvider value="standalone"` makes shared components use a `key_standalone` translation when one exists. Standalone-only texts are in the `standaloneSurvey` namespace.
