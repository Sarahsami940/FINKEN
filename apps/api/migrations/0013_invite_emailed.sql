-- When an account was last emailed its own beta invite code (on sign-up, or
-- from the invite screen). The screen sends one by itself only to accounts
-- that were never sent one, so nobody gets duplicates.
alter table users add column invite_emailed_at timestamptz;
