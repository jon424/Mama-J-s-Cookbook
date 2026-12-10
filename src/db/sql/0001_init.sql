-- Applied by src/db/migrate.ts inside a transaction.
-- Do not add BEGIN/COMMIT in this file.

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  password_hash text not null,
  image_url text,
  bio text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_unique unique (email),
  constraint users_email_lowercase check (email = lower(email)),
  constraint users_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint users_bio_length check (char_length(bio) <= 500)
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint sessions_token_hash_unique unique (token_hash)
);

create index sessions_user_id_idx on sessions (user_id);
create index sessions_expires_at_idx on sessions (expires_at);

create table recipes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references users (id) on delete cascade,
  title text not null,
  summary text not null default '',
  story text not null default '',
  servings integer,
  prep_minutes integer,
  cook_minutes integer,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recipes_title_length check (char_length(btrim(title)) between 1 and 140),
  constraint recipes_summary_length check (char_length(summary) <= 500),
  constraint recipes_story_length check (char_length(story) <= 5000),
  constraint recipes_servings_positive check (servings is null or (servings > 0 and servings <= 100)),
  constraint recipes_prep_minutes_range check (prep_minutes is null or (prep_minutes >= 0 and prep_minutes <= 1440)),
  constraint recipes_cook_minutes_range check (cook_minutes is null or (cook_minutes >= 0 and cook_minutes <= 1440))
);

create index recipes_author_id_idx on recipes (author_id);
create index recipes_created_at_idx on recipes (created_at desc);

create table ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes (id) on delete cascade,
  position integer not null,
  amount text not null default '',
  unit text not null default '',
  name text not null,
  note text,
  constraint ingredients_position_unique unique (recipe_id, position),
  constraint ingredients_position_nonnegative check (position >= 0),
  constraint ingredients_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint ingredients_amount_length check (char_length(amount) <= 40),
  constraint ingredients_unit_length check (char_length(unit) <= 40)
);

create index ingredients_recipe_id_idx on ingredients (recipe_id);

create table steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes (id) on delete cascade,
  position integer not null,
  body text not null,
  constraint steps_position_unique unique (recipe_id, position),
  constraint steps_position_nonnegative check (position >= 0),
  constraint steps_body_length check (char_length(btrim(body)) between 1 and 2000)
);

create index steps_recipe_id_idx on steps (recipe_id);

create table recipe_collaborators (
  recipe_id uuid not null references recipes (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  invited_by uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint recipe_collaborators_pkey primary key (recipe_id, user_id)
);

create index recipe_collaborators_user_id_idx on recipe_collaborators (user_id);

create table comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes (id) on delete cascade,
  author_id uuid not null references users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_body_length check (char_length(btrim(body)) between 1 and 2000)
);

create index comments_recipe_id_idx on comments (recipe_id, created_at);

create table likes (
  recipe_id uuid not null references recipes (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint likes_pkey primary key (recipe_id, user_id)
);

create index likes_user_id_idx on likes (user_id);

create or replace function hearth_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_touch_updated_at
before update on users
for each row execute function hearth_touch_updated_at();

create trigger recipes_touch_updated_at
before update on recipes
for each row execute function hearth_touch_updated_at();

create trigger comments_touch_updated_at
before update on comments
for each row execute function hearth_touch_updated_at();

create or replace function hearth_guard_collaborator()
returns trigger
language plpgsql
as $$
declare
  recipe_author uuid;
begin
  select author_id into recipe_author from recipes where id = new.recipe_id;
  if recipe_author is null then
    raise exception 'recipe not found';
  end if;
  if new.user_id = recipe_author then
    raise exception 'recipe author cannot be a collaborator';
  end if;
  if new.invited_by is distinct from recipe_author then
    raise exception 'only the recipe creator can invite collaborators';
  end if;
  return new;
end;
$$;

create trigger recipe_collaborators_guard
before insert or update on recipe_collaborators
for each row execute function hearth_guard_collaborator();
