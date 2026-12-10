-- Applied by src/db/migrate.ts inside a transaction.
-- Do not add BEGIN/COMMIT in this file.

create table password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint password_resets_token_hash_unique unique (token_hash)
);

create index password_resets_user_id_idx on password_resets (user_id);
