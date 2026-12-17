-- The Phase 1 Auth trigger covers future sign-ups. Keep existing users too.
insert into sisacare.profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;
