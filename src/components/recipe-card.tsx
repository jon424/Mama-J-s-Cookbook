import Link from "next/link";
import { Heart, MessageCircle } from "lucide-react";
import { UserAvatar } from "@/components/user-avatar";
import { bandColor } from "@/lib/format";
import type { RecipeSummary } from "@/lib/recipes";

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const details = [recipe.serves ? `Serves ${recipe.serves}` : null, recipe.cookingTime].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/recipes/${recipe.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-transform hover:-translate-y-0.5"
    >
      <div
        className={recipe.imageUrl ? "relative h-36" : "flex min-h-36 items-end p-4"}
        style={{ backgroundColor: recipe.imageUrl ? undefined : bandColor(recipe.id) }}
      >
        {recipe.imageUrl ? (
          // User uploads are authenticated same-origin files, so the optimizer is skipped.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <p className="font-serif text-3xl leading-tight text-white">{recipe.title}</p>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          {recipe.categories.length > 0 ? (
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{recipe.categories.join(" · ")}</p>
          ) : null}
          <h2 className="font-serif text-2xl leading-tight tracking-tight group-hover:text-primary">{recipe.title}</h2>
          {details ? <p className="mt-1 text-sm text-muted-foreground">{details}</p> : null}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <UserAvatar name={recipe.author.name} imageUrl={recipe.author.imageUrl} className="size-6 text-[10px]" />
            {recipe.author.name}
          </span>
          <span className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Heart className="size-3.5" />
              {recipe.likeCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="size-3.5" />
              {recipe.commentCount}
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
