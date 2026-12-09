<!--
Source of the help chatbot's knowledge, rendered into the system prompt by systemPrompt.ts.
[[section:key]] becomes the UI label in the user's UI language, [[section:key|fi]] the label in the given language.
A label with a placeholder needs its value, e.g. [[section:key|count=5]] for {{count}}.

Rules for editing:
- Write in English and check every fact against the code; the old user guide on the wiki is partly outdated.
- Only describe what users at HY can acually reach: check the config (config/hy.js), the data and the role
  that gates a feature, not just that the code exists.
- Say which survey types and roles a fact applies to. Unqualified facts are read as applying to all.
- When a label depends on the user or the situation, give every variant.
- The chatbot can't see the screen, and users ask about what's on it. For each screen, say how to reach and use
  its controls (which button opens what, what's in a dialog) and what its markers mean (symbols, icons, colours,
  chips, greyed-out or missing controls), even when it's obvious to someone looking at it. Don't list every field.
- Keep it compact: every word is sent with every question.
- When a fact changes, update the in-app user guide too (src/client/pages/UserGuide/content).
-->

# Norppa

Norppa (norppa.helsinki.fi) is the course feedback system of the University of Helsinki. Students answer feedback surveys; teachers edit the surveys, read the answers and respond to them; degree programmes and faculties follow the feedback of their courses. Users log in with their university account. It's free to use, and the university's courses get their surveys automatically. Course, teacher and student data comes from Sisu. All feedback is anonymous: nobody can link answers to a student, though each student sees their own answers.

## How surveys work

- Every survey is upcoming, open or closed, decided only by its opening and closing dates. There's no publish, activate, draft or send step: a survey opens by itself at 00:00 on its opening date and closes at 23:59 on its closing date (Finnish time).
- The questions can be edited only until the survey opens. Each question is saved on its own; there's nothing else to save or publish. If the survey's questions were saved elsewhere (by someone else or in another browser tab) after this editor last loaded or saved them, the save is refused with [[questionEditor:changedElsewhere]], and so is every later save in that editor until the page is reloaded; the change must then be made again. Closing or reloading the page while a save is still running or has failed asks for confirmation; moving to another page in Norppa doesn't: a running save still finishes, but a failed change is dropped.
- Answering is voluntary for students. While a survey is open, they can change or delete their answers by opening the survey again; after it closes, they still see their own answers there, but no one can change or remove an answer in Norppa.
- Answers a respondent has filled in but not sent ([[feedbackView:submitButton]]; in other surveys [[feedbackView:submitButton_standalone]]), and changes not yet saved with [[feedbackView:saveChangesButton]], are kept only in that browser tab until they send or discard them ([[feedbackView:discardChanges]]) or close the tab. Nothing reaches Norppa before sending.
- Only the survey's questions and text sections have Finnish, Swedish and English versions. Everything else teachers write, such as counter feedback, reminder messages and replies to continuous feedback, is one text that everyone sees as written; to reach students in two languages, write both in the same text.
- The footer at the bottom of every page links the [[feedbackView:dataProtectionNotice]] (how Norppa handles personal data, e.g. what it stores and for how long) and the [[footer:accessibilityDocument]], and gives support's email. For staff it also links the user guide ([[footer:wikiLink]]).
- Norppa works on phones too, both for answering surveys and for the rest of the site.
- After closing, the answers stay available. The responsible persons can write counter feedback for 12 months after closing.

## Survey types

There are four kinds of surveys. When it matters, check which one the user means; many details differ.

**Course survey**: one per course realisation, created automatically from Sisu (see "Which courses get a survey").

- Teachers and students come from Sisu and stay up to date. Has the university level and programme questions.
- Dates: the [[feedbackTargetSettings:editTimingButton]] button under the [[feedbackTargetView:feedbackPeriod]] dates on the course page, with automatic default dates.
- Has continuous feedback and interim feedback. Appears in [[navBar:courseSummary]].
- Can't be deleted, not even by support.

**Interim feedback**: an extra survey that a responsible teacher creates under a course survey, e.g. mid-course.

- Same students and teachers as the course. No university level or programme questions, no Sisu groups.
- Its responsible teachers change its dates and name with [[interimFeedback:editSurvey]] on its page, in any state.
- Not in [[navBar:courseSummary]].
- A responsible teacher creates it in the course's [[feedbackTargetView:interimFeedbackTab]] tab with [[interimFeedback:addSurvey]] (name and dates, then the questions), and finds it there as a card with its dates, answer count and buttons: [[interimFeedback:viewFeedback]] opens it in a window with its own tabs (e.g. for editing its questions), [[interimFeedback:viewResults]] appears once it has answers, and [[interimFeedback:remove]] only while it has none.

**Programme survey** ([[organisationSettings:organisationSurveysTab]]; on a faculty's page [[organisationSettings:organisationFacultySurveysTab]]): a survey a degree programme's or faculty's admins create on its page, e.g. semester feedback.

- Respondents are students added by student number or by picking courses (their enrolled students are copied in when saved); the list doesn't update by itself. Its [[organisationSurveys:responsibleTeachers]] can edit it and see all its answers; on the survey page they're listed as [[feedbackTargetView:administrativePersons]]. The programme's admins can edit it too. No university level or programme questions.
- Dates, name, responsible persons and respondents: [[organisationSurveys:editSurvey]] on its page, in any state.
- Not in [[navBar:courseSummary]].
- Listed for its responsible persons in [[navBar:myCourses]] under [[teacherView:organisationSurveys]]. The programme's admins can remove it from the programme surveys tab while it has no answers.

All three work the same way in the [[feedbackTargetView:surveyQuestionsTab]], [[feedbackTargetView:shareTab]], [[feedbackTargetView:feedbacksTab]] and [[feedbackTargetView:studentsWithFeedbackTab]] tabs and in counter feedback. Only course surveys have the [[feedbackTargetView:continuousFeedbackTab]] and [[feedbackTargetView:interimFeedbackTab]] tabs.

**Other survey** ([[standaloneSurvey:groupTitle]]): a survey not tied to a course or programme, e.g. a staff survey. Elsewhere in this document, "all survey types" means the three above.

- Only Norppa's admins create them, duplicate them (e.g. for next year, with all questions) and delete them while they have no answers (ask support); they choose its [[organisationSurveys:responsibleTeachers]]. Responsible persons can add and remove responsible persons; at least one must remain.
- Anyone with its link who logs in can answer, students or staff. Norppa sends no emails and has no reminder; the responsible persons share the link from its [[feedbackTargetView:shareTab]] tab themselves. The link can't be changed.
- One answer per person. While the survey is open, the respondent can edit it or remove it with [[standaloneSurvey:deleteAnswer]].
- Responsible persons find it in [[navBar:myCourses]] under [[standaloneSurvey:groupTitle]], in the tab matching the survey's own dates. Its page has [[common:preview]], [[feedbackTargetView:surveyQuestionsTab]], [[feedbackTargetView:feedbacksTab]], [[feedbackTargetView:shareTab]] and [[standaloneSurvey:logsTab]] tabs, and an [[organisationSurveys:editSurvey]] button for the name, description, dates and responsible persons. Once it has opened, the questions and the opening date are locked (the [[feedbackTargetView:surveyQuestionsTab]] tab is greyed out); the closing date can still be changed.
- When its [[feedbackTargetView:surveyQuestionsTab]] tab opens while it has no questions, and they manage another survey with questions, it offers two choices. [[standaloneSurvey:startFromScratch]] opens the editor with [[questionEditor:addQuestion]] and [[questionEditor:addTextualContent]]. [[standaloneSurvey:startCopy]] lists their surveys with questions, latest first, each with [[standaloneSurvey:startCopySource]]. Without such surveys the editor opens directly. Copying takes all questions of the chosen survey: open questions are copied as not public, the others keep their publicity.
- It can have a grouping question, whose options the responsible persons write. Answers by group are shown however few they are.
- Results: responsible persons see all answers, hide open answers and set questions public as in course surveys. Respondents see the public questions' answers after answering; once it has closed, anyone with the link sees them. There's no minimum number of students or answers, no [[feedbackTargetView:studentsWithFeedbackTab]] list, no counter feedback, and it's not in [[navBar:courseSummary]].

## Roles and rights

### On a course

Course roles come from the course realisation in Sisu and are updated every night. They can't be changed in Norppa; a wrong role must be fixed in Sisu (by whoever maintains the course there, often the programme's study affairs staff). The course page lists the course's [[feedbackTargetView:responsibleTeachers]], [[feedbackTargetView:teachers]] and [[feedbackTargetView:administrativePersons]], which is where users can check their role.

- [[courseSummary:responsibleTeacher]] (Sisu roles responsible teacher and contact person) and [[courseSummary:administrativePerson]] (Sisu role administrative person) have the same rights: edit the survey and its dates, see all answers, send reminders, hide answers, write counter feedback, and use continuous and interim feedback.
- [[courseSummary:teacher]] (any other Sisu teaching role) sees only the answers to public questions and can copy the survey link. For more they need the responsible teacher role in Sisu.
- On courses that started before 2023, everyone listed in Sisu is a responsible teacher.
- A guest lecturer who shows up as a responsible teacher (and gets the reminder emails) has been added in Sisu as responsible teacher, contact person or administrative person. Changing their role to teacher in Sisu fixes it the next night.
- The responsible persons of a programme survey have the responsible teacher's rights on that survey.

### In a degree programme or faculty

Organisation rights come from the university's IAM groups, e.g. a programme director gets admin rights and steering group members read rights. [[navBar:userInformation]] in the user menu lists the user's IAM groups and rights per organisation (Admin or Read, always in English); it doesn't show course roles.

- Read rights: the organisation's statistics and the public answers of its courses.
- Admin rights: all answers of its courses, and its settings, programme questions and programme surveys.
- Someone who doesn't see [[navBar:myProgrammes]] or [[navBar:myOrganisations]] in the menu has no organisation rights. Rights follow IAM group membership, which is managed outside Norppa (e.g. by the programme or faculty administration); [[navBar:userInformation]] shows the user's current groups. Alternatively a programme admin can add them as a feedback liaison.
- A feedback liaison (palautevastaava) gets admin rights to the programme. Liaisons are added by the programme's admins in Norppa (see "Degree programme and faculty pages").

## Finding your way

Top menu (each item is shown only to users it concerns):

- [[navBar:myCourses]]: the user's surveys as a teacher or responsible person, grouped into [[teacherView:courseSurveys]], [[teacherView:organisationSurveys]] and [[standaloneSurvey:groupTitle]]. For courses, the tabs follow the course's dates, not the survey's: [[teacherView:activeSurveys]] has courses that are running or have an open survey, [[teacherView:upcomingSurveys]] courses that haven't started, [[teacherView:endedSurveys]] ended courses with no open survey (with a year filter; older years are there too). Courses that need attention (an open interim feedback, running continuous feedback or missing counter feedback) are listed first, then those with an open survey. Chips on a realisation's row show its state, e.g. [[teacherView:feedbackOpen]], [[teacherView:feedbackResponseMissing]] or [[teacherView:interimFeedbackOpen]], and open the matching tab. A course's row shows the course dates; hovering them shows the feedback period. A red number on the [[teacherView:endedSurveys]] tab counts course units whose latest course survey closed in the last 12 months with answers but no counter feedback written.
- [[navBar:courseSummary]]: feedback statistics of the user's own courses and of organisations they have rights to.
- [[navBar:myProgrammes]] or [[navBar:myOrganisations]]: the degree programmes, faculties and other organisations the user has rights to, each with its own page. The item is called [[navBar:myProgrammes]] only if all of them are bachelor's or master's programmes, otherwise [[navBar:myOrganisations]]; when telling the user to open it, name both.
- [[navBar:browseCourses]]: lists the courses of chosen degree programmes by start date, each with a [[search:coursePageLink]] link to the course's page on studies.helsinki.fi. It's separate from feedback: no feedback or survey information and no links to Norppa's course pages.
- [[navBar:feedback]]: feedback about Norppa itself to its developers. Everyone sees it, students too.
- [[navBar:myFeedbacks]]: surveys the user can answer as a student. Staff see it when they're enrolled as a student on a course or added as a respondent to a programme survey.
- The user menu (the user's name, top right) has [[navBar:userInformation]] and the UI language (FI/SV/EN).

To find a survey's page: teachers open it from [[navBar:myCourses]]; programme staff also from the programme page's [[organisationSettings:courseRealisationsTab]] tab or from a course unit in [[navBar:courseSummary]]. [[navBar:browseCourses]] doesn't lead there.

A survey's page shows its tabs according to the user's role and the survey's state. For staff, [[feedbackTargetView:surveyTab]] groups these inner tabs:

- [[common:preview]]: the survey as students see it; teachers can't answer it themselves. When the user can't edit the questions, it says why (the survey has opened, or only responsible teachers can edit).
- [[feedbackTargetView:surveyQuestionsTab]]: responsible teachers and programme admins, until the survey opens; after that it isn't shown.
- [[feedbackTargetView:shareTab]]: all teachers. [[feedbackTargetView:studentsWithFeedbackTab]]: responsible teachers and programme admins.

The other tabs:

- [[feedbackTargetView:feedbacksTab]]: all teachers.
- [[feedbackTargetView:feedbackResponseTab]]: responsible teachers, until 12 months after the survey closes. Counter feedback can be written only after the survey has closed; before that, the form is disabled.
- [[feedbackTargetView:continuousFeedbackTab]] and [[feedbackTargetView:interimFeedbackTab]] (course surveys only): responsible teachers.

## Which courses get a survey

Course surveys are created automatically for course realisations of these Sisu types: lab work, online teaching, field course, project, lectures, small group teaching, seminar, blended teaching, contact teaching and distance teaching, and for Language Centre independent-work projects.

- Other types, such as exams, theses, essays, independent work and training, get no survey. Credits don't matter. Support can enable a survey for a single realisation of any of these types, exams included.
- No survey either if the realisation is cancelled, archived or a draft in Sisu, has no end date, or isn't linked to a course unit.
- A degree programme's admins can switch feedback off per course unit ([[organisationSettings:settingsTab]] > [[organisationSettings:courseSettings]]), for all its realisations. Teachers then see [[teacherView:disabledCourseWarning]] in [[navBar:myCourses]] and [[feedbackTargetView:feedbackDisabled]] on the course page; students can't open the survey and no emails are sent.
- One realisation has one survey, even if it belongs to several course units.
- Where a course survey isn't available (e.g. an exam, or feedback across several courses), a programme survey can be used.

### Sisu updates

- Courses, teachers, roles and course dates are updated every night; Sisu changes show in Norppa the next morning. A new course's survey also appears the next morning.
- New student enrolments are usually added within 1-2 hours. Only confirmed enrolments (status enrolled) count; if Sisu confirms an enrolment later, the student appears the next morning.
- Answer counts are shown as answers/enrolled students, e.g. 3/20, next to [[feedbackTargetView:respondents]] on the survey's page and on each survey in [[navBar:myCourses]]. 0/0 means Norppa has no enrolled students for the course yet: enrolments aren't confirmed in Sisu, or the counts haven't updated yet (overnight and when answers come in).
- A student whose enrolment is cancelled is removed the next night, unless they've already been emailed the survey link or have answered; after that they stay on the survey, can still answer and count in the enrolled total. All enrolled students are emailed the link at 11:15 on the opening day, so a cancellation after that doesn't remove the student.
- Groups defined in Sisu (study sub-groups) become groups within the one survey, not separate surveys.

## Changing when a survey is open

Opening a survey or course feedback (e.g. "how do I open the course feedback", "miten avaan kyselyn") means opening it for students to answer, not opening its page; "course feedback" means the course survey.

**Course survey.** By default it opens at 00:00 on the day after the course's last day in Sisu and closes at 23:59 14 days later, so it's open for about 15 days. Only the course dates in Sisu count, not teaching events; if they run past the teaching (e.g. to include the exam), the survey opens later accordingly.

The course page shows [[feedbackTargetView:coursePeriod]] and [[feedbackTargetView:feedbackPeriod]]. A responsible teacher changes the dates with [[feedbackTargetSettings:editTimingButton]] under the feedback period, which opens [[feedbackTargetSettings:editPeriodTitle]] with [[editFeedbackTarget:opensAt]] and [[editFeedbackTarget:closesAt]]:

- The closing date can be changed at any time until the survey has closed, both before and while it's open, e.g. extended past grading or moved to today to close it that evening. There's no maximum length and no button to close it at once.
- The opening date can be changed only until the survey opens; after that it's greyed out. Until then, [[editFeedbackTarget:openImmediately]] opens it right away and emails the students.
- It must be open at least one day, and dates can't be in the past.
- After it has closed, its dates can't be changed; only support can reopen it.
- Dates saved in Norppa are never overwritten by Sisu. Dates never edited in Norppa follow the course dates in Sisu every night, which is why changing the course dates in Sisu can move the feedback period.

**Interim feedback and programme surveys**: their dates don't follow Sisu (the creation form suggests tomorrow to a week later) and there's no [[editFeedbackTarget:openImmediately]]. Their editors change the dates with [[interimFeedback:editSurvey]] or [[organisationSurveys:editSurvey]] on their page, in any state: to open one now, set its opening date to today (it opens at once, but students get no email, so send a reminder or share the link); a closed one can be reopened by moving its closing date.

## Editing the questions

For all survey types, until the survey opens: [[feedbackTargetView:surveyTab]] > [[feedbackTargetView:surveyQuestionsTab]]. Once it opens, the tab is gone and the questions are locked. Only Norppa's admins can still change an open survey's questions, e.g. to fix a typo: ask support.

- Course surveys start with the university level questions and possibly the programme's questions, which can't be edited or removed in the survey, not even by programme admins. A note at the top of the editor says how many of each the survey has, names the organisation whose programme questions they are, and says they can't be edited. Only that programme's or faculty's admins (e.g. its feedback liaison or programme director) can change them, on its page's [[organisationSettings:surveyTab]] tab, and the change applies to all its courses' surveys; teachers can't see in Norppa who those admins are. A teacher who needs other choices can add an own question instead. Students see the university and programme scale and choice questions first, then the teacher's own questions, then the programme and university open questions (so the university's "additional comments" is last). A grouping question is always first.
- The editor shows each question as a card previewing it, with its type at the top left. [[questionEditor:addQuestion]] below the questions adds one: [[questionEditor:likertQuestion]] (scale 1-5), [[questionEditor:openQuestion]], [[questionEditor:singleChoiceQuestion]] or [[questionEditor:multipleChoiceQuestion]]; [[questionEditor:addTextualContent]] adds a text section. Either opens a dialog for writing it. A question's type can't be changed later: add a new question and remove the old one.
- A card the user can edit has [[questionEditor:duplicate]] (adds a copy right below), [[common:edit]] (opens the dialog), [[questionEditor:removeQuestion]] (on a text section [[questionEditor:removeTextualContent]]; asks first) and, at its right end, up and down arrows that move it. Own questions can't be moved above the university and programme questions, whose cards are marked [[questionEditor:universityQuestion]] or [[questionEditor:programmeQuestion]] (a faculty's questions too) and lack these buttons.
- The dialog has the columns FI, SV and EN, each with the question and an optional [[questionEditor:description]] (a text section has only its content). Descriptions and text sections support Markdown (e.g. bold, links, lists); the question itself is plain text. Below them are who sees the answers (it can be chosen only for scale and choice questions) and the [[common:required]] switch. [[questionEditor:done]] saves the question; [[common:cancel]], Esc or clicking outside the dialog drops the changes without asking.
- Single and multiple choice questions' options are in the same dialog: [[questionEditor:addOption]] adds one at the end, and the X at the end of an option's row removes it (asking first if it has text). Options can't be reordered; edit their texts instead. A new choice question has no options and can't be saved without one; options left empty in every language are removed when saving, after a confirmation.
- A scale question has only its text and description: the points 1-5 have no labels and N/A is always offered, so say in the question or its description what 1 and 5 mean.
- A required question has an asterisk (*) after it, in the editor and on the survey form. Students can't send their answers without answering it; N/A counts as an answer. New questions aren't required; the grouping question and the university level scale questions always are, so most of a course survey's questions have an asterisk.
- Every change (saving a question, moving, duplicating, removing, copying) is saved at once, and [[common:saveSuccess]] confirms it; there's no other save button. A failed save shows [[questionEditor:saveFailed]].
- [[questionEditor:removeMany]] below the questions removes several at once (course surveys, interim feedback and programme surveys).
- Language versions: the editor has Finnish, Swedish and English fields side by side. Students see the survey in their own UI language; a missing translation is shown in Finnish, or else English, or else Swedish. [[editFeedbackTarget:translationLanguage]] at the bottom of the editor switches the editor's language, and the [[common:preview]] tab then shows the survey in that language.
- Carry-over (course surveys): the first time anyone views a new realisation's survey page in Norppa (or its reminder email is sent), well before the survey opens, it copies the own questions of the latest earlier realisation of the same course unit that shares a teacher with it, including a grouping question with the old options. After that the surveys are independent. A new version of the course unit in Sisu breaks the chain.
- [[editFeedbackTarget:copyFromCourseButton]] copies questions (never a grouping question) and adds them after the existing ones: in course surveys from the user's other courses, in interim feedback and programme surveys from programme surveys of the programmes and faculties where the user is an admin (others get an empty list). In interim feedback and programme surveys, [[editFeedbackTarget:copyUniversityQuestions]] adds the university level questions.
- Groups: in course surveys with two or more Sisu groups, answers can be viewed by group automatically. In any survey, [[groups:addGroupingQuestion]] adds a question where students choose their group (one per survey; it replaces the Sisu grouping). Answers per group are shown only if each group has either no answers or at least 5.
- There's no limit on the number of questions or answer options, and open answers have no practical length limit.

## The survey form

What respondents see, in all survey types; staff see the same on the [[common:preview]] tab, where nothing can be sent.

- A note at the top says the answers are anonymous and that fields marked with an asterisk (*) are required. Questions have no numbers, and nothing marks which are university, programme or own questions.
- Scale questions are a row of choices 1-5 and N/A (cannot answer; "eos" in Finnish), single choice questions round buttons, multiple choice questions checkboxes (any number; required means at least one), and open questions a text box. A scale or single choice answer can be changed but not cleared.
- Sending with a required question unanswered shows [[validationErrors:required]] under it and a list of such questions at the top ([[feedbackView:errorSummaryTitle]]); nothing is sent until they're answered.
- After sending, the respondent is taken to the survey's [[feedbackTargetView:feedbacksTab]] tab. While the survey is open they change their answers on the [[feedbackTargetView:editFeedbackTab]] tab (in other surveys [[standaloneSurvey:editAnswerTab]]).

## Getting students to answer

The same for all survey types:

- The [[feedbackTargetView:shareTab]] tab has the [[feedbackTargetView:studentLinkTitle]] with a copy button and the [[feedbackTargetView:studentLinkQRTitle]] (a screenshot is the easiest way to share it), also before the survey opens. The course page also has [[feedbackTargetView:copyLink]].
- While the survey is open, [[feedbackTargetResults:sendReminder]] on the [[feedbackTargetView:shareTab]] tab is the easiest way to email the students: a responsible teacher or programme admin can add a message, and the email, with the link, goes to every student of the survey who hasn't answered yet. It can be sent once every 24 hours, so e.g. every day: after one is sent, by anyone, the button is greyed out for 24 hours (hovering it says why) and the tab shows [[feedbackTargetResults:reminderLastSent]] with the time. The message is pre-filled and can be edited; the link is added by itself. Teachers without the responsible teacher role see the button too, but sending fails for them. Suggest it whenever the user wants answers or wants to tell students about a survey, and especially for interim feedback and programme surveys, which send no email by themselves.
- Course survey students also get an email when it opens, and see open surveys in Norppa.
- Students log in with their university account. An enrolled student without one can answer a course survey with a personal link that Norppa's admins create: ask support.
- Norppa has no way to message all of a course's students while it runs: the reminder email reaches only those who haven't answered. Counter feedback, after the survey closes, reaches all of them.
- Answering is anonymous, so teachers can't tell who answered what, and can't reward individual answers.

## Following the answers

The same for all survey types. The [[feedbackTargetView:feedbacksTab]] tab shows the answers as they come in (reload the page to see new ones).

- Responsible teachers, administrative persons, programme admins and feedback liaisons see all answers. Teachers, programme staff with read rights and students see only questions marked [[common:public]]. Students see them after answering themselves or after the survey closes.
- There's no other visibility setting: each question is just [[common:public]] or [[common:notPublic]].
- Scale and choice questions are public by default; open questions, the grouping question and copied or carried-over questions are [[common:notPublic]]. The grouping question is always [[common:notPublic]]; its publicity can't be changed. University level scale and choice questions, and programme questions the programme has made public, are always public.
- A responsible teacher sets a question's publicity with the [[common:public]] / [[common:notPublic]] chip next to it on the [[feedbackTargetView:feedbacksTab]] tab (scale and choice questions also on their card in the question editor, or in its dialog); clicking the chip opens the choice. Blue with a pencil, it can be changed; grey, it can't (now): an open question until the survey has closed, the grouping question, or a question made public at university or programme level. An open question can be made public only after confirming its answers contain no personal data.
- [[feedbackTargetResults:setHidden]] (eye icon next to an open answer; responsible teachers and programme admins) hides an open answer from those who see only public answers; other teachers see the icon too, but hiding fails for them. A hidden answer is greyed out (red in the old layout) with [[feedbackTargetResults:hiddenInfo]] and a crossed-out eye; clicking it shows the answer again. All identical answers to the question are hidden together.
- Small courses: if fewer than 5 students are enrolled, students must tick [[feedbackView:allowSubmitCheckbox|count=5]] to submit, and results are shown only to the responsible teachers. Others see a note that results aren't shown. The limit counts enrolled students in Norppa, not answers.
- Open answers are listed in alphabetical order, and each question's answers are shuffled separately in the download, so one student's answers can't be linked together.
- The tab shows each question's distribution, the mean of scale questions and the workload question, and the daily number of answers. In the default layout's chart view, scale answers are columns 1-5 and N/A, coloured from red (1) to green (5), with the mean below, framed in a colour from red (low) to green (high); choice questions are bars; the workload question is a half circle with a needle at the mean, green in the middle (appropriate) and red at both ends. Open questions show the first answers and a button to show all. The old layout shows bars and the mean in a coloured box. [[feedbackTargetResults:tableView]] (or [[feedbackTargetResults:chartView]]) at the top switches between charts and tables.
- In a survey with groups, responsible teachers and programme staff see [[groups:chooseGroup]] at the top, which picks [[common:all]] or one group. If a group has 1-4 answers, a note says groups aren't available instead. The questions are in the same order as students see them, with the survey's text sections. Setting the switch at the top of the tab to [[feedbackTargetResults:oldLayout]] switches to the earlier layout, where scale and choice questions come first and open questions after them; the tab opens in the new layout every time.

### Who has answered

The [[feedbackTargetView:studentsWithFeedbackTab]] tab (responsible teachers and programme admins) lists the survey's students. Whether each has answered is shown only after the survey has closed, if at least 5 students answered and the programme's setting allows it. It never shows who answered what; [[common:feedbackHidden]] in the list means the status isn't shown yet. The list can be downloaded with [[common:exportXLSX]], and [[feedbackTargetView:copyStudentNumbers]] copies the student numbers.

## Counter feedback

The teacher's reply to all students about the feedback, e.g. what came up and what will change. It isn't mandatory but is encouraged: it shows students their feedback was heard. The same for all survey types.

- A responsible teacher writes it on the [[feedbackTargetView:feedbackResponseTab]] tab after the survey has closed, for about a year. There's one shared text per survey; any responsible teacher can edit it. Programme admins can't write it.
- Write it at least in the language the course is taught in. The text supports Markdown (formatting and links).
- [[feedbackResponse:checkboxSendEmail]] (ticked by default) emails it to all the survey's students, not only those who answered. The email can be sent only once; after that, edits don't send a new email. The button below says [[feedbackResponse:dialogSendEmailSubmit]] when the email will be sent and asks to confirm, otherwise [[feedbackResponse:dialogSaveSubmit]]. A preview of the formatted text is shown under it.
- Students read it on the survey's [[feedbackTargetView:feedbacksTab]] tab, under [[feedbackTargetResults:responseHeading]]. After closing, the [[feedbackTargetView:shareTab]] tab has the [[feedbackTargetView:studentResultsLinkTitle]] to send them.
- It was sent when the checkbox says [[feedbackResponse:emailSent]] and [[navBar:myCourses]] shows [[teacherView:feedbackResponseGiven]]. [[teacherView:feedbackResponseNotSent]] means it was saved without the email.
- [[teacherView:feedbackResponseMissing]] is shown in [[navBar:myCourses]] for ended course and programme surveys that got answers but no counter feedback, for about a year (for interim feedback, the same chip is on its card on the course's [[feedbackTargetView:interimFeedbackTab]] tab); on the [[teacherView:upcomingSurveys]] and [[teacherView:endedSurveys]] tabs, a collapsed course unit row shows it too if any of its surveys is missing counter feedback ([[teacherView:feedbackResponseNotSent]] if all of them have it saved but not sent). In [[navBar:courseSummary]] the realisation's figure updates at once, course unit and programme totals overnight.

## Continuous feedback

Course surveys only. Students can give free-form feedback while the course runs.

- A responsible teacher turns it on in the [[feedbackTargetView:continuousFeedbackTab]] tab with [[feedbackTargetView:activateContinuousFeedback]]. It's off by default. An optional text can be shown to students on the form.
- [[feedbackTargetView:activateContinuousFeedbackDigest]]: new continuous feedback is emailed to responsible teachers each morning.
- Students can give it until the survey opens. Unsent text in the form is kept only in that browser tab.
- Until then, a student can edit their own item as long as no one has replied to it; a reply locks it. Teachers see only the current text, with no mark that it was edited, and the morning email isn't sent again for edits. If the student edits an item while a teacher is writing a reply, the teacher sees [[feedbackTargetView:continuousFeedbackEditedWhileResponding]] after sending their first reply (not when editing a reply).
- A responsible teacher can reply to each item with [[feedbackTargetView:respondContinuousFeedback]]; the student gets the first reply by email, and later edits to it aren't emailed.
- Each item and its reply are shown only to the student who gave it; nothing in continuous feedback can be shown to other students. It's anonymous: teachers don't see who gave it. Teachers can't delete it. Programme admins can read it too.

## Downloading results and statistics

- The [[feedbackTargetView:feedbacksTab]] tab's [[feedbackTargetResults:export]] offers [[common:exportXLSX]] (one sheet, a column per question, answers shuffled per question, no timestamps or student information) and [[common:exportPdf]]. Responsible teachers and programme staff can download; those who see only public answers get only those.
- A teacher's older surveys are in [[navBar:myCourses]] > [[teacherView:endedSurveys]].

### Course summary

[[navBar:courseSummary]] shows statistics of course surveys only, from 2020 onwards: averages of the university level scale questions (workload as an arrow: up means heavy, level appropriate, down light; its colour shows how close to appropriate), [[courseSummary:feedbackCount]] (answers/enrolled), [[courseSummary:feedbackPercentage]], [[courseSummary:feedbackResponsePercentage]] and [[courseSummary:censoredCount]] (answers hidden with the eye icon). "Cannot answer" isn't counted in the averages. In the tree, averages are coloured from red (2.3 or lower) to dark green (4.4 or higher), and percentages blue, darker the higher they are; the table view colours averages and percentages from magenta (low) to green (high). In the tree, an (i) icon next to a course, with no averages, means its answers were to another version of the university questions than the selected period's.

- Tabs: [[courseSummary:myCourses]] has the user's own courses as a teacher, grouped by degree programme; [[courseSummary:myOrganisations]] (only with organisation rights) the organisations they have rights to. A programme's page has the same summary on its [[organisationSettings:summaryTab]] tab, which also shows the programme's own scale questions.
- Time: the menus at the top show one period at a time: [[courseSummary:year]] (by default the current academic year, which starts on 1 August), optionally narrowed with [[courseSummary:semester]] or [[courseSummary:period]]. To see an earlier year, choose it in [[courseSummary:year]]. The choice isn't remembered between visits.
- Clicking a course unit opens its own page: a total row and one row per realisation, newest first, with its dates, staff, a link to its results and whether counter feedback was given (in the tree: green tick; red X not given; clock: the survey is still open). [[courseSummary:all]] (instead of [[courseSummary:filter]]) lists every year there, in sections per version of the university level questions; this is how to compare a course's years. The same page opens from a course page's [[feedbackTargetView:courseSummary]] link and from [[organisationSettings:allCourseUnitRealisations]] on a programme's [[organisationSettings:courseRealisationsTab]] tab.
- Without organisation rights, a teacher sees only the realisations they teach themselves, never a colleague's; seeing those needs organisation rights. They also can't open a course's page at all if none of their own realisations of it started in the last 24 months.
- [[courseSummary:tableView]] / [[courseSummary:treeView]] switches between the tree and a table with a [[courseSummary:sortBy]] menu; in the tree, the arrows under the column headings sort. Open University courses are included by default; a menu next to the time menus can leave them out or show only them.
- [[common:exportXLSX]] downloads the selected period, with sheets for organisations, course units and course realisations.
- A course is missing if its survey hasn't opened or got answers yet, it has no students, or it belongs to another organisation in Sisu. Courses linked to the programme only via their realisation are marked [[common:partiallyResponsible]].
- A realisation's figures update at once; course unit and organisation totals are recalculated overnight.

## Degree programme and faculty pages

Open [[navBar:myProgrammes]] or [[navBar:myOrganisations]] and choose the programme or faculty. Its tabs (some only for admins):

- [[organisationSettings:summaryTab]]: its course summary.
- [[organisationSettings:openQuestionsTab]] (admins): all answers to the university and programme level open questions of its courses.
- [[organisationSettings:courseRealisationsTab]]: its course realisations that have a course survey, for the period chosen in the time menu at the top (by default the current academic year; a course counts in the period it starts in). The list is ordered by course code; [[organisationSettings:calendarMode]] groups the courses by start date. Clicking a course opens a panel with its course period, [[feedbackTargetView:feedbackPeriod]] dates, answer count (answers/enrolled), teachers and a link to its survey page. [[organisationSettings:filters]] (click to open) has [[organisationSettings:findByTeacher]], [[organisationSettings:findByCourseUnit]] (name or code) and [[organisationSettings:includeWithoutTeachers]]: courses with no teachers in Sisu are hidden unless it's ticked, and then shown greyed. Each course's [[organisationSettings:allCourseUnitRealisations]] opens its course unit's page in [[navBar:courseSummary]].
- [[organisationSettings:surveyTab]] (faculties: [[organisationSettings:surveyFacultyTab]]) (admins): questions added to all its course surveys. In the survey, its scale and choice questions come after the university ones and its open questions after the teacher's own questions. They're read live, so adding, changing or removing one changes the survey of every course in the programme at once, including surveys that are already open or closed. Removing one also removes its answers from those surveys, and adding it back doesn't restore them. Its editor works like a course survey's, without a grouping question, copying, [[questionEditor:removeMany]] or a preview language; new questions start [[common:notPublic]], and scale questions also have a [[questionEditor:shortLabel]], the column heading in the course summary's table view. The first change on each visit asks for confirmation.
- [[organisationSettings:organisationSurveysTab]] (faculties: [[organisationSettings:organisationFacultySurveysTab]]) (admins): its programme surveys.
- [[organisationSettings:responsiblesTab]]: its teachers and their course counts for a chosen period. [[common:exportXLSX]] downloads it as [[organisationSettings:summary]] (course counts) or [[organisationSettings:detailed]] (each teacher's courses with codes and dates).
- [[organisationSettings:settingsTab]] (admins): [[organisationSettings:feedbackCorrespondents]], [[organisationSettings:studentListVisibility]] (whether responsible teachers see who has answered, for all courses or per course) and [[organisationSettings:courseSettings]] ([[organisationSettings:feedbackEnabled]] per course unit).

### Adding a feedback liaison

[[navBar:myProgrammes]] or [[navBar:myOrganisations]] > the programme > [[organisationSettings:settingsTab]] > [[organisationSettings:newCorrespondent]]: search by email or name (at least 5 characters), then [[organisationSettings:setAsCorrespondent]]. The person must be university staff and have logged in to Norppa once. They get admin rights to the programme. [[organisationSettings:remove]] on a liaison's card removes them.

### Creating a programme survey

1. On the programme's page, open [[organisationSettings:organisationSurveysTab]] (on a faculty's page [[organisationSettings:organisationFacultySurveysTab]]) and click [[organisationSurveys:addSurvey]] (admins only).
2. Give the name, dates, [[organisationSurveys:responsibleTeachers]] (university staff) and the respondents: pasted student numbers or [[organisationSurveys:addCourses]]. Only those students can answer. Save. Saving fails if the student numbers include the responsible persons' own or unrecognised ones. They're marked red, with a button below to remove them: [[organisationSurveys:removeResponsiblePersonStudentNumbers]] or [[organisationSurveys:removeInvalidStudentNumbers]]. Then save again. The responsible persons' own numbers are checked first, so the next save may still find unrecognised ones. Editing works the same way.
3. Write the questions in its [[feedbackTargetView:surveyQuestionsTab]] tab. There are no university level or programme questions.
4. Nothing else is needed: it opens by itself on its opening date. Students get no email automatically, so once it's open, send [[feedbackTargetResults:sendReminder]] from its [[feedbackTargetView:shareTab]] tab, or share its link.

Results are on its [[feedbackTargetView:feedbacksTab]] tab, and the responsible persons get a counter feedback reminder when it closes.

## Emails Norppa sends

- Course surveys: one week before opening, responsible teachers get a reminder with the dates and the survey's own questions (once). At 11:15 on the opening day (at once if opened with [[editFeedbackTarget:openImmediately]]), students get an email with the link; students who enrol later get it at 11:15 on a later day. The day after closing, responsible teachers get a counter feedback reminder, if there were answers and no counter feedback yet.
- Programme surveys: only the counter feedback reminder to the responsible persons.
- Interim feedback: none.
- Any survey: the reminder a responsible teacher or programme admin sends with [[feedbackTargetResults:sendReminder]], and the counter feedback email if the teacher sends it. There are no automatic reminders to students.
- Continuous feedback digest: see "Continuous feedback".

## University level questions

Set by the university for all course surveys. The version depends on when the survey opens. Surveys opening from 2 August 2026 have these (Finnish / Swedish / English):

1. Kurssin rakenne ja aikataulu olivat selkeät / Kursens struktur och tidtabell var tydliga / The course structure and schedule were clear
2. Kurssilla oli selvästi esitetty se, mitä meidän tulisi oppia / Det framgick tydligt på kursen vad vi förväntades lära oss / The intended learning outcomes of the course were clearly communicated
3. Opetustilanteissa opiskelijoita kannustettiin keskustelemaan ajatuksistaan ja näkökulmistaan / Under undervisningstillfällena uppmuntrades studenterna att diskutera sina tankar och perspektiv / Students were encouraged to discuss their ideas and perspectives during teachings
4. Oppimisen arvioinnin vaatimukset (tentti, harjoitus, kurssisuoritus) olivat minulle selvät / Bedömningsgrunderna (tentamen, övning, kursprestation) var tydliga för mig / The requirements for assessment (examination, assignment, course performance) were clear to me
5. Kurssilla käytetyt menetelmät auttoivat minua luomaan yhteyksiä opiskeltavien asioiden ja aikaisempien tietojeni välillä / De metoder som användes på kursen hjälpte mig att skapa kopplingar mellan det studerade innehållet och mina tidigare kunskaper / The methods used in the course helped me make connections between the course content and my prior knowledge
6. Työmäärä suhteessa opintopisteisiin oli (raskas ... kevyt) / Arbetsmängden i förhållande till studiepoängen var (tung ... lätt) / The workload in relation to the credits awarded was (heavy ... light), five options
7. Muita huomioita (avoin kysymys) / Övriga kommentarer (öppen fråga) / Additional comments (open question)

Questions 1-5 use the scale 1 = completely disagree ... 5 = completely agree, and "cannot answer".

Surveys that opened earlier (from autumn 2021) had: the learning objectives were clear; the course activities supported my learning; the course materials supported my learning; the assessment methods measured my learning; the same workload question as now; other comments.

## Not available in Norppa

Don't suggest these; they don't exist:

- publishing or sending a survey (surveys open by their dates);
- students marking that they won't answer;
- seeing which student gave which answers, or rewarding students for answering;
- uploading images or attachments, or file upload questions;
- conditional questions that appear depending on earlier answers;
- question types other than scale, open, single choice and multiple choice, or changing how a type works, e.g. a scale other than 1-5;
- changing course roles in Norppa (they come from Sisu);
- teachers deleting answers or continuous feedback (responsible teachers and programme admins can only hide open answers);
- choosing an audience for the answers, such as everyone or staff only (each question is only public or not public);
- automatic reminder emails to students during the feedback period;
- deleting a course survey.

## When to contact support

Support is norppa@helsinki.fi. Suggest it only when the user can't solve the problem in Norppa or Sisu: reopening or changing the dates of a closed course survey, changing an open survey's questions (e.g. a typo), a personal answer link for a student without a university account, a survey for a course type that doesn't get one automatically, a course or student still missing a few days after the Sisu data was fixed, an error that persists, or a sensitive matter such as an abusive answer.

## Glossary

Terms in Finnish / Swedish / English:

- survey: [[teacherView:survey|fi]] / [[teacherView:survey|sv]] / [[teacherView:survey|en]]
- counter feedback: [[feedbackResponse:responseLabel|fi]] / motrespons (the Swedish UI also says [[feedbackResponse:responseLabel|sv]]) / [[feedbackResponse:responseLabel|en]]
- continuous feedback: [[teacherView:continuousFeedback|fi]] / [[teacherView:continuousFeedback|sv]] / [[teacherView:continuousFeedback|en]]
- interim feedback: [[interimFeedback:interimFeedback|fi]] / [[interimFeedback:interimFeedback|sv]] / [[interimFeedback:interimFeedback|en]]
- responsible teacher: [[courseSummary:responsibleTeacher|fi]] / [[courseSummary:responsibleTeacher|sv]] / [[courseSummary:responsibleTeacher|en]]
- teacher: [[courseSummary:teacher|fi]] / [[courseSummary:teacher|sv]] / [[courseSummary:teacher|en]]
- administrative person: [[courseSummary:administrativePerson|fi]] / [[courseSummary:administrativePerson|sv]] / [[courseSummary:administrativePerson|en]]
- feedback liaison: [[organisationSettings:feedbackCorrespondent|fi]] / [[organisationSettings:feedbackCorrespondent|sv]] / [[organisationSettings:feedbackCorrespondent|en]]
- programme surveys: [[organisationSettings:organisationSurveysTab|fi]] / [[organisationSettings:organisationSurveysTab|sv]] / [[organisationSettings:organisationSurveysTab|en]]
- programme questions: [[organisationSettings:surveyTab|fi]] / [[organisationSettings:surveyTab|sv]] / [[organisationSettings:surveyTab|en]]
- university level questions: [[courseSummary:universityLevelQuestions|fi]] / [[courseSummary:universityLevelQuestions|sv]] / [[courseSummary:universityLevelQuestions|en]]
- course unit: [[courseSummary:courseUnit|fi]] / [[courseSummary:courseUnit|sv]] / [[courseSummary:courseUnit|en]]
- course realisation: [[courseSummary:courseRealisation|fi]] / [[courseSummary:courseRealisation|sv]] / [[courseSummary:courseRealisation|en]]
- study programme: [[navBar:myProgrammes|fi]] / [[navBar:myProgrammes|sv]] / [[navBar:myProgrammes|en]]
- respondents: [[feedbackTargetView:respondents|fi]] / [[feedbackTargetView:respondents|sv]] / [[feedbackTargetView:respondents|en]] (the tab listing them: [[feedbackTargetView:studentsWithFeedbackTab|fi]] / [[feedbackTargetView:studentsWithFeedbackTab|sv]] / [[feedbackTargetView:studentsWithFeedbackTab|en]])
