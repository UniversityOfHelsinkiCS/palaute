# Question formats

May be outdated, needs review asap.

The question data (question format and answer format) is stored in JSONB which is schemaless, so the format is described here.

## Follow-up condition

A follow-up question has `condition`, a column of its own beside `data`. It's shown when its parent is shown and the parent's answer includes any of `optionIds`: option ids of a choice question, or values `"0"`–`"5"` of a Likert question.

```json
{
  "condition": { "questionId": 123, "optionIds": ["5cc74529-5ea4-4c24-9365-568d7a792cda"] }
}
```

## Likert

Question data example:

```json
{
  "data": {
    "label": "Example label",
    "description": "Example description"
  }
}
```

Feedback data example:

```json
{
  "data": "1"
}
```

## Single choice

Question data example:

```json
{
  "data": {
    "label": "Example label",
    "options": [{ "label": "Example option label", "id": "5cc74529-5ea4-4c24-9365-568d7a792cda" }]
  }
}
```

Feedback data example:

```json
{
  "data": "5cc74529-5ea4-4c24-9365-568d7a792cda"
}
```

## Multiple choice

Question data example:

```json
{
  "data": {
    "label": "Example label",
    "options": [{ "label": "Example option label", "id": "5cc74529-5ea4-4c24-9365-568d7a792cda" }]
  }
}
```

Feedback data example:

```json
{
  "data": ["5cc74529-5ea4-4c24-9365-568d7a792cda"]
}
```

## Open

Question data example:

```json
{
  "data": {
    "label": "Example label"
  }
}
```

Feedback data example:

```json
{
  "data": "Example open feedback"
}
```
