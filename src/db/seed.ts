import { getDb } from "@/db";
import { createRecipe, inviteCollaborator } from "@/lib/recipes";
import type { RecipeInput } from "@/lib/validators";
import { addComment, toggleLike } from "@/lib/social";
import { createUser } from "@/lib/users";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/passwords";
import { eq, inArray } from "drizzle-orm";

const demoEmails = ["mom@email.sample", "alex@email.sample", "sam@email.sample"];

const password = "cookbook-demo";

const gravy: RecipeInput = {
  title: "Sunday gravy",
  serves: "8",
  cookingTime: "about 3 hours",
  preheat: null,
  categories: ["meat/poultry"],
  ingredients: [
    { amount: "2", unit: "tbsp", name: "olive oil", note: "" },
    { amount: "1", unit: "lb", name: "Italian sausage", note: "casings split" },
    { amount: "1", unit: "", name: "onion", note: "small dice" },
    { amount: "4", unit: "cloves", name: "garlic", note: "Alex doubles this" },
    { amount: "2", unit: "tbsp", name: "tomato paste", note: "" },
    { amount: "28", unit: "oz", name: "whole tomatoes", note: "crush them by hand" },
    { amount: "1", unit: "tsp", name: "dried oregano", note: "" },
    { amount: "", unit: "", name: "salt and a pinch of sugar", note: "only if the tomatoes are sharp" },
  ],
  steps: [
    { body: "Warm the oil in a heavy pot and brown the sausage. Leave the fond." },
    { body: "Soften the onion, then the garlic, then the tomato paste until it darkens a shade." },
    { body: "Add the tomatoes, oregano, and a little water. Simmer uncovered, stirring when you pass the stove, for about three hours." },
    { body: "Salt at the end. Serve over whatever pasta is in the house, with a bowl of the sausage on the side." },
  ],
};

const biscuits: RecipeInput = {
  title: "Buttermilk breakfast biscuits",
  serves: "8",
  cookingTime: "14 min",
  preheat: "450°F",
  categories: ["baked goods"],
  ingredients: [
    { amount: "2", unit: "cups", name: "all-purpose flour", note: "plus more for the counter" },
    { amount: "1", unit: "tbsp", name: "baking powder", note: "" },
    { amount: "1/2", unit: "tsp", name: "baking soda", note: "" },
    { amount: "1", unit: "tsp", name: "salt", note: "" },
    { amount: "6", unit: "tbsp", name: "cold butter", note: "in thin pieces" },
    { amount: "3/4", unit: "cup", name: "buttermilk", note: "plus a splash if the dough looks dusty" },
  ],
  steps: [
    { body: "Heat the oven to 450°F. Stir the dry ingredients, then cut in the butter until the biggest pieces are pea-sized." },
    { body: "Pour in the buttermilk and stir until a shaggy dough forms. Fold it over itself twice on the counter." },
    { body: "Pat to about an inch thick, cut, and bake until the tops are deep gold, 12 to 14 minutes." },
  ],
};

const crisp: RecipeInput = {
  title: "Skillet peach crisp",
  serves: "6",
  cookingTime: "40 min",
  preheat: "375°F",
  categories: ["desserts"],
  ingredients: [
    { amount: "2", unit: "lb", name: "peaches", note: "sliced, skins on if they are thin" },
    { amount: "2", unit: "tbsp", name: "sugar", note: "or honey" },
    { amount: "1", unit: "tsp", name: "lemon juice", note: "" },
    { amount: "3/4", unit: "cup", name: "oats", note: "" },
    { amount: "1/2", unit: "cup", name: "flour", note: "" },
    { amount: "1/3", unit: "cup", name: "brown sugar", note: "" },
    { amount: "6", unit: "tbsp", name: "butter", note: "melted" },
    { amount: "1/2", unit: "tsp", name: "salt", note: "" },
  ],
  steps: [
    { body: "Heat the oven to 375°F. Toss the peaches with sugar and lemon in an oven-safe skillet." },
    { body: "Stir the oats, flour, brown sugar, salt, and butter until clumpy. Scatter over the fruit." },
    { body: "Bake until the top is brown and the peach juices are bubbling, about 40 minutes. Let it sit for ten before serving." },
  ],
};

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "1") {
    throw new Error("Refusing to seed a production database. Set ALLOW_DEMO_SEED=1 to override.");
  }

  const db = await getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, "mom@email.sample")).limit(1);
  if (existing[0]) {
    const passwordHash = await hashPassword(password);
    await db.update(users).set({ passwordHash }).where(inArray(users.email, demoEmails));
    console.log("Updated the demo passwords.");
    console.log("Sign in with mom@email.sample / cookbook-demo");
    return;
  }

  const mom = await createUser(db, {
    membership: "create",
    name: "Marjorie Hale",
    email: "mom@email.sample",
    password,
    familyName: "Jackson Family Cookbook",
  });
  const alex = await createUser(db, {
    membership: "join",
    name: "Alex Hale",
    email: "alex@email.sample",
    password,
    joinCode: mom.joinCode,
  });
  const sam = await createUser(db, {
    membership: "join",
    name: "Sam Hale",
    email: "sam@email.sample",
    password,
    joinCode: mom.joinCode,
  });

  await db.update(users).set({ bio: "Keeps the Sunday pot full and the index cards in the drawer." }).where(eq(users.id, mom.id));
  await db.update(users).set({ bio: "Makes the biscuits if someone else starts the coffee." }).where(eq(users.id, alex.id));
  await db.update(users).set({ bio: "Shows up with fruit and a skillet." }).where(eq(users.id, sam.id));

  const sunday = await createRecipe(db, mom.id, gravy, null);
  await inviteCollaborator(db, mom.id, sunday.id, alex.email);
  await addComment(db, alex.id, sunday.id, "I doubled the garlic last Christmas and nobody complained.");
  await toggleLike(db, sam.id, sunday.id);

  const breakfast = await createRecipe(db, mom.id, biscuits, null);
  await addComment(db, sam.id, breakfast.id, "Don't walk away when the oven is this hot.");

  await createRecipe(db, sam.id, crisp, null);

  console.log("Seeded the Hale family.");
  console.log("mom@email.sample, alex@email.sample, sam@email.sample");
  console.log("password: cookbook-demo");
}

main()
  .then(() => {
    process.exit(0);
  })

  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
