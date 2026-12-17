-- A dedicated server credential is created separately with a strong password.
-- Browser roles retain their existing read-only RLS policies.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'sisacare_backend') then
    raise exception 'Create the sisacare_backend login role before this migration';
  end if;
end $$;

grant usage on schema sisacare to sisacare_backend;
grant select, insert, update, delete on all tables in schema sisacare to sisacare_backend;
alter default privileges for role postgres in schema sisacare
  grant select, insert, update, delete on tables to sisacare_backend;

-- The role is used only by FastAPI, which enforces owner and administrator
-- permissions before opening a database connection. It has no grants on Auth
-- or legacy public application tables.
do $$ declare table_name text; begin
  for table_name in
    select tablename from pg_tables where schemaname = 'sisacare'
  loop
    if not exists (
      select 1 from pg_policies where schemaname = 'sisacare'
        and tablename = table_name and policyname = 'sisacare_backend_access'
    ) then
      execute format('create policy sisacare_backend_access on sisacare.%I '
                     || 'for all to sisacare_backend using (true) with check (true)', table_name);
    end if;
  end loop;
end $$;
