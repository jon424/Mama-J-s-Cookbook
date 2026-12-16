import { describe, expect, it } from "vitest";
import { parseRecipeForm, recipeSchema, registerSchema } from "@/lib/validators";

function recipeForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  form.set("title", overrides.title ?? "Tuesday beans");
  form.set("serves", overrides.serves ?? "4");
  form.set("cookingTime", overrides.cookingTime ?? "45 min");
  form.set("preheat", overrides.preheat ?? "375°F");
  form.append("category", overrides.category ?? "vegetables");
  form.append("ingredientAmount", "1");
  form.append("ingredientUnit", "lb");
  form.append("ingredientName", "dried beans");
  form.append("ingredientNote", "soaked overnight");
  form.append("stepBody", "Simmer until tender.");
  return form;
}

describe("validators", () => {
  it("accepts a family account", () => {
    const parsed = registerSchema.safeParse({
      membership: "create",
      name: "  Marjorie Hale ",
      email: "Mom@email.sample",
      password: "hearth-demo",
      familyName: "  Jackson Family Cookbook ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.membership === "create") {
      expect(parsed.data.email).toBe("mom@email.sample");
      expect(parsed.data.name).toBe("Marjorie Hale");
      expect(parsed.data.familyName).toBe("Jackson Family Cookbook");
    }
  });

  it("rejects a short password", () => {
    const parsed = registerSchema.safeParse({
      membership: "join",
      name: "Sam",
      email: "sam@email.sample",
      password: "short",
      joinCode: "JACKSON",
    });
    expect(parsed.success).toBe(false);
  });

  it("reads a recipe form and drops a blank extra row", () => {
    const form = recipeForm();
    form.append("ingredientAmount", "");
    form.append("ingredientUnit", "");
    form.append("ingredientName", "  ");
    form.append("ingredientNote", "");
    form.append("stepBody", "   ");

    const parsed = parseRecipeForm(form);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.ingredients).toHaveLength(1);
      expect(parsed.data.steps).toHaveLength(1);
      expect(parsed.data.serves).toBe("4");
      expect(parsed.data.categories).toEqual(["vegetables"]);
      expect(parsed.data.preheat).toBe("375°F");
    }
  });

  it("asks for an ingredient and a step", () => {
    const parsed = recipeSchema.safeParse({
      title: "Empty pot",
      serves: "",
      cookingTime: "",
      preheat: "",
      categories: [],
      ingredients: [],
      steps: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("stores an oven number as degrees Fahrenheit and keeps method line breaks", () => {
    const form = recipeForm({ preheat: "400" });
    form.set("stepBody", "Heat the oven.\nBake until the top is gold.");
    const parsed = parseRecipeForm(form);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.preheat).toBe("400°F");
      expect(parsed.data.steps[0]?.body).toBe("Heat the oven.\nBake until the top is gold.");
    }

    const broil = parseRecipeForm(recipeForm({ preheat: "broil" }));
    expect(broil.ok).toBe(true);
    if (broil.ok) expect(broil.data.preheat).toBe("broil");

    const tooCold = parseRecipeForm(recipeForm({ preheat: "50" }));
    expect(tooCold.ok).toBe(false);
    if (!tooCold.ok) {
      expect(tooCold.values?.preheat).toBe("50");
      expect(tooCold.values?.title).toBeTruthy();
    }
  });

  it("accepts serves as a word", () => {
    const parsed = parseRecipeForm(recipeForm({ serves: "group" }));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.data.serves).toBe("group");
  });
});
