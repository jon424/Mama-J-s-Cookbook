-- Applied by src/db/migrate.ts inside a transaction.
-- Do not add BEGIN/COMMIT in this file.

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text not null,
  created_at timestamptz not null default now(),
  constraint families_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint families_join_code_unique unique (join_code),
  constraint families_join_code_format check (join_code ~ '^[A-Z0-9]{6,12}$')
);

alter table users add column family_id uuid references families (id) on delete restrict;
alter table recipes add column family_id uuid references families (id) on delete restrict;

insert into families (name, join_code)
select 'Jackson Family Cookbook', 'JACKSON'
where exists (select 1 from users where family_id is null)
  and not exists (select 1 from families where join_code = 'JACKSON');

update users
set family_id = (select id from families where join_code = 'JACKSON')
where family_id is null
  and exists (select 1 from families where join_code = 'JACKSON');

update recipes as recipe
set family_id = member.family_id
from users as member
where member.id = recipe.author_id
  and recipe.family_id is null;

alter table users alter column family_id set not null;
alter table recipes alter column family_id set not null;

create index users_family_id_idx on users (family_id);
create index recipes_family_id_idx on recipes (family_id);

create or replace function cookbook_recipe_family()
returns trigger
language plpgsql
as $$
declare
  author_family uuid;
begin
  select family_id into author_family from users where id = new.author_id;
  if author_family is null or author_family is distinct from new.family_id then
    raise exception 'recipe must belong to the author family';
  end if;
  return new;
end;
$$;

create trigger recipes_family_guard
before insert or update of author_id, family_id on recipes
for each row execute function cookbook_recipe_family();

create or replace function hearth_guard_collaborator()
returns trigger
language plpgsql
as $$
declare
  recipe_author uuid;
  recipe_family uuid;
  member_family uuid;
begin
  select author_id, family_id into recipe_author, recipe_family from recipes where id = new.recipe_id;
  if recipe_author is null then
    raise exception 'recipe not found';
  end if;
  if new.user_id = recipe_author then
    raise exception 'recipe author cannot be a collaborator';
  end if;
  if new.invited_by is distinct from recipe_author then
    raise exception 'only the recipe creator can invite collaborators';
  end if;
  select family_id into member_family from users where id = new.user_id;
  if member_family is distinct from recipe_family then
    raise exception 'collaborator must belong to the recipe family';
  end if;
  return new;
end;
$$;

create or replace function cookbook_guard_family_member()
returns trigger
language plpgsql
as $$
declare
  recipe_family uuid;
  member_family uuid;
  member_id uuid;
begin
  select family_id into recipe_family from recipes where id = new.recipe_id;
  if tg_table_name = 'likes' then
    member_id := new.user_id;
  else
    member_id := new.author_id;
  end if;
  select family_id into member_family from users where id = member_id;
  if recipe_family is null or member_family is distinct from recipe_family then
    raise exception 'only members of this family cookbook can do that';
  end if;
  return new;
end;
$$;

create trigger comments_family_guard
before insert or update of author_id, recipe_id on comments
for each row execute function cookbook_guard_family_member();

create trigger likes_family_guard
before insert or update of user_id, recipe_id on likes
for each row execute function cookbook_guard_family_member();
