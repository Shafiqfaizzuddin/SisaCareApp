# Bilingual rollout and municipal intake summary

This feature branch adds a BM default and an EN switch to the principal public, sign-in, reporting, and admin review screens. The browser stores the display preference under `sisacare-language`. The preference is not a login credential and does not change old reports. Stored waste category and status values remain English identifiers; the interface translates only their display labels.

The report draft endpoint accepts `locale=ms|en`. Existing callers default to English; the new report form explicitly sends the selected language. The local Ollama prompt receives grouped observed facts and a language instruction. The backend validates its short output and uses a language-specific factual template on failure. A language switch marks the generated draft stale and offers regeneration without replacing reporter edits. This branch does not translate historical titles or descriptions.

Waste names and reviewed handling guidance have maintained BM translations in `ai/config/waste_labels_ms.json` and `ai/config/waste_guidance_ms.json`. A missing guidance translation yields a conservative BM assessment note. Neither the language switch nor Ollama changes classification rules or station acceptance.

## Learn article migration

`supabase/migrations/20261206000100_bilingual_education.sql` adds four nullable columns to `sisacare.education_articles`: `title_ms`, `summary_ms`, `body_ms`, and `image_alt_ms`. Existing English content, images, IDs, publication status, and timestamps are retained. The local SQLite repository adds these columns to older local databases before reading articles. Apply the Supabase migration in a development project and verify article counts and an existing image before deploying the backend code to PostgreSQL. Then deploy the backend and frontend. Do not edit the original Phase 1 migration or clear the article table.

Administrators can enter a complete BM article alongside the English fields. When any of the three BM text fields is missing, the public BM view shows the original English article with an explicit language notice; it does not machine-translate or mislabel it. Review the wording and image alt text before publishing a BM translation.

## Email templates

Report and administrator notification emails contain BM text followed by English. The repository's Supabase signup and staff-invite templates are also bilingual. Hosted Supabase Auth templates are configured in its dashboard and do not update merely because these files change; publish them separately after testing confirmation and invitation links. Existing queued email events and recipients are unchanged.

## Municipal intake

The admin report detail screen displays a read-only intake summary from saved report facts. It shows the reported timestamp and location, distinct waste groups and application categories, plus an uncertainty note. Google place selection and reverse geocoding now retain structured street, city, state, postcode, and country fields when Google supplies them. A manually corrected address clears those derived fields; failed geocoding still permits a confirmed pin and description. This change does not make photo analysis depend on maps. The summary does not infer physical item counts, waste volume, vehicle type, road obstruction, severity, hazardous contents, or DOE scheduled-waste codes. Agency routing is marked unconfigured. A reverse-geocoded state alone does not establish jurisdiction or an official partner. Those operational decisions require reviewed service-area configuration, source evidence, and administrator action.

## Further rollout work

Some service errors, model-supplied explanations, analytics reasons, and historical article/report content remain in English. Translate and test those paths before describing every response as fully bilingual. Evaluate real BM Ollama responses and both email versions in a development environment. No live database migration or hosted template update is performed by this branch.
