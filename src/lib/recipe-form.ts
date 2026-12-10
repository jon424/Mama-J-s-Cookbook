export type RecipeFormValues = {
  title: string;
  serves: string;
  cookingTime: string;
  preheat: string;
  categories: string[];
  ingredients: { amount: string; unit: string; name: string; note: string }[];
  steps: { body: string }[];
};

export const emptyRecipeForm: RecipeFormValues = {
  title: "",
  serves: "",
  cookingTime: "",
  preheat: "",
  categories: [],
  ingredients: [{ amount: "", unit: "", name: "", note: "" }],
  steps: [{ body: "" }],
};

export function toRecipeForm(recipe: {
  title: string;
  serves: string | null;
  cookingTime: string | null;
  preheat: string | null;
  categories: string[];
  ingredients: { amount: string; unit: string; name: string; note: string | null }[];
  steps: { body: string }[];
}): RecipeFormValues {
  return {
    title: recipe.title,
    serves: recipe.serves ?? "",
    cookingTime: recipe.cookingTime ?? "",
    preheat: recipe.preheat?.match(/\d{1,3}/)?.[0] ?? "",
    categories: recipe.categories,
    ingredients: recipe.ingredients.map((item) => ({
      amount: item.amount,
      unit: item.unit,
      name: item.name,
      note: item.note ?? "",
    })),
    steps: recipe.steps.map((step) => ({ body: step.body })),
  };
}
