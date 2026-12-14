import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array | Buffer }>({
  dataType() {
    return "bytea";
  },
  toDriver(value) {
    return Buffer.from(value);
  },
  fromDriver(value) {
    return value instanceof Uint8Array ? value : new Uint8Array(value);
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
};

export const families = pgTable(
  "families",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    joinCode: text("join_code").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("families_join_code_unique").on(table.joinCode),
    check("families_name_length", sql`char_length(btrim(${table.name})) between 1 and 80`),
    check("families_join_code_format", sql`${table.joinCode} ~ '^[A-Z0-9]{6,12}$'`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "restrict" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    imageUrl: text("image_url"),
    bio: text("bio").notNull().default(""),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("users_email_unique").on(table.email),
    index("users_family_id_idx").on(table.familyId),
    check("users_email_lowercase", sql`${table.email} = lower(${table.email})`),
    check("users_name_length", sql`char_length(btrim(${table.name})) between 1 and 80`),
    check("users_bio_length", sql`char_length(${table.bio}) <= 500`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("password_resets_token_hash_unique").on(table.tokenHash),
    index("password_resets_user_id_idx").on(table.userId),
  ],
);

export const recipes = pgTable(
  "recipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "restrict" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    serves: text("serves"),
    cookingTime: text("cooking_time"),
    preheat: text("preheat"),
    imageUrl: text("image_url"),
    ...timestamps,
  },
  (table) => [
    index("recipes_author_id_idx").on(table.authorId),
    index("recipes_family_id_idx").on(table.familyId),
    index("recipes_created_at_idx").on(table.createdAt),
    check("recipes_title_length", sql`char_length(btrim(${table.title})) between 1 and 140`),
    check("recipes_serves_length", sql`${table.serves} is null or char_length(btrim(${table.serves})) between 1 and 40`),
    check(
      "recipes_cooking_time_length",
      sql`${table.cookingTime} is null or char_length(btrim(${table.cookingTime})) between 1 and 40`,
    ),
    check("recipes_preheat_length", sql`${table.preheat} is null or char_length(btrim(${table.preheat})) between 1 and 40`),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("categories_family_name_lower_unique").on(table.familyId, sql`lower(${table.name})`),
    index("categories_family_id_idx").on(table.familyId),
    check("categories_name_length", sql`char_length(btrim(${table.name})) between 1 and 40`),
  ],
);

export const recipeCategories = pgTable(
  "recipe_categories",
  {
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.recipeId, table.categoryId] })],
);

export const ingredients = pgTable(
  "ingredients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    amount: text("amount").notNull().default(""),
    unit: text("unit").notNull().default(""),
    name: text("name").notNull(),
    note: text("note"),
  },
  (table) => [
    uniqueIndex("ingredients_position_unique").on(table.recipeId, table.position),
    index("ingredients_recipe_id_idx").on(table.recipeId),
    check("ingredients_position_nonnegative", sql`${table.position} >= 0`),
    check("ingredients_name_length", sql`char_length(btrim(${table.name})) between 1 and 120`),
    check("ingredients_amount_length", sql`char_length(${table.amount}) <= 40`),
    check("ingredients_unit_length", sql`char_length(${table.unit}) <= 40`),
  ],
);

export const steps = pgTable(
  "steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    body: text("body").notNull(),
  },
  (table) => [
    uniqueIndex("steps_position_unique").on(table.recipeId, table.position),
    index("steps_recipe_id_idx").on(table.recipeId),
    check("steps_position_nonnegative", sql`${table.position} >= 0`),
    check("steps_body_length", sql`char_length(btrim(${table.body})) between 1 and 2000`),
  ],
);

export const collaborators = pgTable(
  "recipe_collaborators",
  {
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.recipeId, table.userId] }),
    index("recipe_collaborators_user_id_idx").on(table.userId),
  ],
);

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    ...timestamps,
  },
  (table) => [
    index("comments_recipe_id_idx").on(table.recipeId, table.createdAt),
    check("comments_body_length", sql`char_length(btrim(${table.body})) between 1 and 2000`),
  ],
);

export const images = pgTable(
  "images",
  {
    id: uuid("id").primaryKey(),
    contentType: text("content_type").notNull(),
    bytes: bytea("bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "images_content_type",
      sql`${table.contentType} in ('image/jpeg', 'image/png', 'image/gif', 'image/webp')`,
    ),
    check("images_bytes_size", sql`octet_length(${table.bytes}) between 1 and 4194304`),
  ],
);

export const likes = pgTable(
  "likes",
  {
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.recipeId, table.userId] }),
    index("likes_user_id_idx").on(table.userId),
  ],
);
