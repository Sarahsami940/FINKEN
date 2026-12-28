-- Finken's plans (brief §35 to §37). Everyone starts on Free. Until payments
-- are connected, Finken gives a plan with the beta command. The API applies
-- plans only when PLANS=on; during the closed beta everything is included.
alter table users add column plan text not null default 'free' check (plan in ('free', 'plus', 'business'));
alter table users add column plan_changed_at timestamptz;
