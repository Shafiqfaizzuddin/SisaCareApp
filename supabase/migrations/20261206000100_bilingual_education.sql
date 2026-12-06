-- Additive translations. Existing English articles, images, IDs, and audit fields stay intact.
alter table sisacare.education_articles add column if not exists title_ms text;
alter table sisacare.education_articles add column if not exists summary_ms text;
alter table sisacare.education_articles add column if not exists body_ms text;
alter table sisacare.education_articles add column if not exists image_alt_ms text;
