# Supabase table audit — 3 December 2026

Project: `SisaCareApp` (`vtgrxxxdyabzpasawdpl`). This audit checked the live `public` schema against the current React/FastAPI code. The active application uses Supabase Auth and Storage; current report and AI records are kept by the FastAPI backend in SQLite. The older `public` tables are not used by the active application request path.

Exact pre-migration row counts:

| Table | Rows | Decision |
| --- | ---: | --- |
| `ai_analyses` | 0 | Dropped with a row-count guard and `RESTRICT`. No active code or database function referenced it. |
| `user_notifications` | 0 | Retained. The legacy `admin_update_report_status` function writes to it. |
| `profiles` | 8 | Retained. Supabase Auth's `on_auth_user_created` trigger inserts profiles. |
| `reports` | 1 | Retained as historical report data. |
| `report_validations` | 1 | Retained as historical review data. |
| `report_status_history` | 2 | Retained as audit history. |
| `reward_transactions` | 3 | Retained as historical reward data. |
| `user_achievements` | 1 | Retained as historical reward data. |
| `user_titles` | 1 | Retained as historical reward data. |
| `educational_content` | 4 | Retained as historical content. |
| `titles` | 6 | Retained because historical profile/title relationships exist. |
| `achievements` | 6 | Retained because historical achievement relationships exist. |
| `reward_rules` | 10 | Retained as historical reward configuration. |
| `waste_categories` | 4 | Retained because historical reports reference categories. |

Supabase Auth held 8 users and Storage held 3 objects before the migration. Neither was modified. The repository also contains newer `sisacare` schema migrations that had not been applied to this project at audit time; this cleanup does not imply those migrations are live.

Migration: `supabase/migrations/20261202165628_drop_empty_legacy_ai_analyses.sql`. It fails if `public.ai_analyses` contains any row, and it drops without `CASCADE`. After application, the table was absent; the Auth sign-up trigger was still present; counts for profiles, reports, rewards, content, users, and storage objects were unchanged.

Do not drop the remaining populated legacy tables without a separate data-retention decision and backup. In particular, deleting `profiles` would disrupt the current Auth creation trigger, even though the application backend does not read that table.
