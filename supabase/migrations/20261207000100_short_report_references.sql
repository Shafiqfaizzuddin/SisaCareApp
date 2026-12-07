-- New references are allocated transactionally. Historical SCA references remain unchanged.
create table if not exists sisacare.report_reference_counter (
  id smallint primary key check (id = 1),
  next_number bigint not null check (next_number > 0)
);

insert into sisacare.report_reference_counter (id, next_number)
select 1, coalesce(max(substring(reference from '^SCAI ([0-9]+)$')::bigint), 0) + 1
from sisacare.reports
on conflict (id) do update
set next_number = greatest(sisacare.report_reference_counter.next_number, excluded.next_number);

alter table sisacare.report_reference_counter enable row level security;
revoke all on sisacare.report_reference_counter from anon, authenticated;
