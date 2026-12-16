"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { emptyRecipeForm, type RecipeFormValues } from "@/lib/recipe-form";
import { cn } from "@/lib/utils";

const QUANTITIES = [
  "1/8",
  "1/4",
  "1/3",
  "1/2",
  "2/3",
  "3/4",
  "1",
  "1 1/4",
  "1 1/2",
  "1 3/4",
  "2",
  "2 1/2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "12",
  "16",
  "24",
  "28",
] as const;

const UNITS = [
  "tsp",
  "tbsp",
  "cup",
  "cups",
  "pint",
  "quart",
  "gallon",
  "oz",
  "fl oz",
  "lb",
  "g",
  "kg",
  "ml",
  "L",
  "pinch",
  "dash",
  "clove",
  "cloves",
  "can",
  "package",
  "bunch",
  "slice",
  "piece",
  "whole",
] as const;

function choices(options: readonly string[], current: string): string[] {
  if (current && !options.includes(current)) return [current, ...options];
  return [...options];
}

type Row = { key: string; amount: string; unit: string; name: string; note: string };
type StepRow = { key: string; body: string };

function withKeys(values: RecipeFormValues): { ingredients: Row[]; steps: StepRow[] } {
  return {
    ingredients: values.ingredients.map((row) => ({ ...row, key: crypto.randomUUID() })),
    steps: values.steps.map((row) => ({ ...row, key: crypto.randomUUID() })),
  };
}

export function RecipeForm({
  action,
  initial = emptyRecipeForm,
  categories,
  submitLabel,
  currentImageUrl,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState & { values?: RecipeFormValues }>;
  initial?: RecipeFormValues;
  categories: string[];
  submitLabel: string;
  currentImageUrl?: string | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState & { values?: RecipeFormValues }, FormData>(
    action,
    initialActionState,
  );
  const [rows, setRows] = useState(() => withKeys(initial));
  const [selected, setSelected] = useState<string[]>(initial.categories);
  const [added, setAdded] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [preheat, setPreheat] = useState(initial.preheat);
  const [draft, setDraft] = useState<RecipeFormValues | null>(null);
  const [revision, setRevision] = useState(0);
  if (state.values && state.values !== draft) {
    setDraft(state.values);
    setRevision((current) => current + 1);
    setRows(withKeys(state.values));
    setSelected(state.values.categories);
    setPreheat(state.values.preheat);
    setNewCategory("");
  }
  const entered = draft ?? initial;
  const showDegrees = preheat.trim() === "" || /^\d/.test(preheat.trim());

  const known = new Set(categories.map((name) => name.toLowerCase()));
  const chips = [
    ...categories,
    ...added.filter((name) => !known.has(name.toLowerCase())),
    ...selected.filter((name) => !known.has(name.toLowerCase()) && !added.some((item) => item.toLowerCase() === name.toLowerCase())),
  ];

  function toggleCategory(name: string) {
    setSelected((current) => {
      const key = name.toLowerCase();
      if (current.some((item) => item.toLowerCase() === key)) {
        return current.filter((item) => item.toLowerCase() !== key);
      }
      return [...current, name];
    });
  }

  function addCategory() {
    const name = newCategory.trim();
    if (!name) return;
    setAdded((current) => (current.some((item) => item.toLowerCase() === name.toLowerCase()) ? current : [...current, name]));
    setSelected((current) => (current.some((item) => item.toLowerCase() === name.toLowerCase()) ? current : [...current, name]));
    setNewCategory("");
  }

  return (
    <form action={formAction} className="space-y-8">
      {selected.map((name) => (
        <input key={name} type="hidden" name="category" value={name} />
      ))}
      {state.error ? (
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          <p className="font-semibold">{state.error}</p>
          {state.fieldErrors ? (
            <ul className="mt-2 list-disc pl-5">
              {Object.entries(state.fieldErrors).flatMap(([key, messages]) =>
                (messages ?? []).map((message) => <li key={`${key}-${message}`}>{message}</li>),
              )}
            </ul>
          ) : null}
        </div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="space-y-2">
          <Label htmlFor="title">Recipe name</Label>
          <Input key={`${revision}-title`} id="title" name="title" defaultValue={entered.title} required placeholder="Sunday gravy" />
        </div>
        <div className="space-y-2">
          <Label>Categories</Label>
          <div className="flex flex-wrap gap-2">
            {chips.map((name) => {
              const active = selected.some((item) => item.toLowerCase() === name.toLowerCase());
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(name)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm font-semibold",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground",
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Input
              id="newCategory"
              name="newCategory"
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Add a category"
              maxLength={40}
            />
            <Button type="button" variant="secondary" onClick={addCategory}>
              Add
            </Button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="serves">Serves</Label>
            <Input key={`${revision}-serves`} id="serves" name="serves" defaultValue={entered.serves} placeholder="8 or group" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cookingTime">Cooking time</Label>
            <Input
              key={`${revision}-cookingTime`}
              id="cookingTime"
              name="cookingTime"
              defaultValue={entered.cookingTime}
              placeholder="45 min"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="preheat">Preheat oven to</Label>
            <div className="relative">
              <Input
                id="preheat"
                name="preheat"
                value={preheat}
                onChange={(event) => setPreheat(event.target.value)}
                placeholder="375 or broil"
                className={showDegrees ? "pr-12" : undefined}
              />
              {showDegrees ? (
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">°F</span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="image">Photo</Label>
          {currentImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={currentImageUrl} alt="" className="h-36 w-full rounded-xl object-cover" />
          ) : null}
          <Input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-3xl">Ingredients</h2>
        <div className="space-y-3">
          {rows.ingredients.map((row, index) => (
            <div key={row.key} className="grid gap-2 rounded-2xl border border-border bg-card p-3 sm:grid-cols-[6.5rem_7.5rem_1fr_auto]">
              <select
                name="ingredientAmount"
                aria-label={`Quantity ${index + 1}`}
                defaultValue={row.amount}
                className="h-10 rounded-xl border border-input bg-card px-2 text-sm"
              >
                <option value="">Qty</option>
                {choices(QUANTITIES, row.amount).map((amount) => (
                  <option key={amount} value={amount}>
                    {amount}
                  </option>
                ))}
              </select>
              <select
                name="ingredientUnit"
                aria-label={`Unit ${index + 1}`}
                defaultValue={row.unit}
                className="h-10 rounded-xl border border-input bg-card px-2 text-sm"
              >
                <option value="">Unit</option>
                {choices(UNITS, row.unit).map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
              <Input name="ingredientName" aria-label={`Ingredient ${index + 1}`} placeholder="flour" defaultValue={row.name} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setRows((current) => ({
                    ...current,
                    ingredients:
                      current.ingredients.length === 1
                        ? current.ingredients
                        : current.ingredients.filter((item) => item.key !== row.key),
                  }))
                }
              >
                Remove
              </Button>
              <Input
                name="ingredientNote"
                aria-label={`Note ${index + 1}`}
                placeholder="optional note"
                defaultValue={row.note}
                className="sm:col-span-4"
              />
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            setRows((current) => ({
              ...current,
              ingredients: [...current.ingredients, { key: crypto.randomUUID(), amount: "", unit: "", name: "", note: "" }],
            }))
          }
        >
          Add ingredient
        </Button>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-3xl">Method</h2>
          <p className="text-sm text-muted-foreground">Press Enter to start a new line.</p>
        </div>
        <ol className="space-y-3">
          {rows.steps.map((row, index) => (
            <li key={row.key} className="flex gap-3 rounded-2xl border border-border bg-card p-3">
              <span className="pt-2 font-serif text-2xl text-primary">{index + 1}</span>
              <Textarea name="stepBody" aria-label={`Step ${index + 1}`} defaultValue={row.body} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setRows((current) => ({
                    ...current,
                    steps: current.steps.length === 1 ? current.steps : current.steps.filter((item) => item.key !== row.key),
                  }))
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ol>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() =>
            setRows((current) => ({
              ...current,
              steps: [...current.steps, { key: crypto.randomUUID(), body: "" }],
            }))
          }
        >
          Add step
        </Button>
      </section>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
