# Student data export

Exports everything Norppa stores about one student as a Finnish PDF, for GDPR data access requests.

```
scripts/student_data_export/export.sh <student number> [YYYYMMDD]
```

Requirements:

- `s3cmd` and `~/.s3cfg`, as for `get_prod_db.sh`.
- Playwright's Chromium: `npx playwright install chromium`. Without it the run fails only after the restore.
- A few GB of free Docker disk space for the restored database.

Behaviour:

- Uses the latest backup in `s3://psyduck/norppa/`, or the given date's.
- Streams the backup into a throwaway Postgres container; the container and its volume are removed on exit.
- Writes `private/student_data_export/<student number>_<date>.pdf` (gitignored), dated by the backup. Delete it after delivery.
- Each run pulls the backup again and overwrites the PDF.
- Covers student data only; sections without data are left out.
- Leaves out `users.created_at`: the login upsert overwrites it with the login time.
