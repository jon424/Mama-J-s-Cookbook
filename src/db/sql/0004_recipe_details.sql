-- Applied by src/db/migrate.ts inside a transaction.
-- Do not add BEGIN/COMMIT in this file.

alter table recipes add column serves text;
alter table recipes add column cooking_time text;
alter table recipes add column preheat text;

update recipes
set serves = servings::text
where servings is not null;

update recipes
set cooking_time = nullif(trim(both ' ' from concat_ws(', ',
  case when prep_minutes is not null then prep_minutes::text || ' min' end,
  case when cook_minutes is not null then cook_minutes::text || ' min' end
)), '')
where prep_minutes is not null or cook_minutes is not null;

alter table recipes drop constraint recipes_summary_length;
alter table recipes drop constraint recipes_story_length;
alter table recipes drop constraint recipes_servings_positive;
alter table recipes drop constraint recipes_prep_minutes_range;
alter table recipes drop constraint recipes_cook_minutes_range;

alter table recipes drop column summary;
alter table recipes drop column story;
alter table recipes drop column servings;
alter table recipes drop column prep_minutes;
alter table recipes drop column cook_minutes;

alter table recipes add constraint recipes_serves_length
  check (serves is null or char_length(btrim(serves)) between 1 and 40);
alter table recipes add constraint recipes_cooking_time_length
  check (cooking_time is null or char_length(btrim(cooking_time)) between 1 and 40);
alter table recipes add constraint recipes_preheat_length
  check (preheat is null or char_length(btrim(preheat)) between 1 and 40);

create table categories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families (id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 40)
);

create unique index categories_family_name_lower_unique on categories (family_id, lower(name));
create index categories_family_id_idx on categories (family_id);

create table recipe_categories (
  recipe_id uuid not null references recipes (id) on delete cascade,
  category_id uuid not null references categories (id) on delete cascade,
  primary key (recipe_id, category_id)
);

insert into categories (family_id, name, is_default)
select families.id, category.name, true
from families
cross join (
  values
    ('appetizers'),
    ('soups/salads'),
    ('vegetables'),
    ('meat/poultry'),
    ('seafood'),
    ('baked goods'),
    ('desserts'),
    ('beverages'),
    ('holiday favorites')
) as category(name)
on conflict do nothing;
