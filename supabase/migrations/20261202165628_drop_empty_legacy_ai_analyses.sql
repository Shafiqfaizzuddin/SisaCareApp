-- The current application stores analysis drafts in the backend SQLite database.
-- This older public.ai_analyses table is unused and was empty at audit time.
-- Preserve it if any rows have been added since that audit.
DO $migration$
DECLARE
    has_rows boolean;
BEGIN
    IF to_regclass('public.ai_analyses') IS NULL THEN
        RETURN;
    END IF;

    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.ai_analyses LIMIT 1)'
        INTO has_rows;
    IF has_rows THEN
        RAISE EXCEPTION 'Refusing to drop public.ai_analyses: table contains rows';
    END IF;

    EXECUTE 'DROP TABLE public.ai_analyses RESTRICT';
END
$migration$;
