-- Applied by src/db/migrate.ts inside a transaction.
-- Do not add BEGIN/COMMIT in this file.

create table images (
  id uuid primary key,
  content_type text not null,
  bytes bytea not null,
  created_at timestamptz not null default now(),
  constraint images_content_type check (content_type in ('image/jpeg', 'image/png', 'image/gif', 'image/webp')),
  constraint images_bytes_size check (octet_length(bytes) between 1 and 4194304)
);
