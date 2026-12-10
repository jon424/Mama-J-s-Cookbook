import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart, Pencil } from "lucide-react";
import {
  deleteRecipeAction,
  inviteCollaboratorAction,
  removeCollaboratorAction,
} from "@/app/actions/recipes";
import { addCommentAction, deleteCommentAction, toggleLikeAction, updateCommentAction } from "@/app/actions/social";
import { CommentEditor, CommentForm } from "@/components/comment-form";
import { InviteForm } from "@/components/invite-form";
import { Page } from "@/components/page";
import { DeleteRecipeButton, PrintButton, PrintOnLoad } from "@/components/recipe-actions";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { bandColor, formatWhen } from "@/lib/format";
import { canDeleteComment, canDeleteRecipe, canEditComment, canEditRecipe, canManageCollaborators } from "@/lib/permissions";
import { getRecipe } from "@/lib/recipes";
import { likeState, listComments } from "@/lib/social";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await params;
  const recipe = await getRecipe(await getDb(), id, user.familyId);
  return { title: recipe?.title ?? "Recipe" };
}

export default async function RecipePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { print } = await searchParams;
  const db = await getDb();
  const recipe = await getRecipe(db, id, user.familyId);
  if (!recipe) notFound();

  const [comments, likes] = await Promise.all([listComments(db, id), likeState(db, id, user.id)]);
  const actor = { id: user.id };
  const canEdit = canEditRecipe(actor, recipe.access);
  const canDelete = canDeleteRecipe(actor, recipe.access);
  const canInvite = canManageCollaborators(actor, recipe.access);

  return (
    <Page className="max-w-3xl">
      {print === "1" ? <PrintOnLoad /> : null}
      <Link href="/recipes" className="no-print text-sm font-semibold text-primary">
        Back to the book
      </Link>
      <div
        className="mt-4 overflow-hidden rounded-[1.6rem] border border-border"
        style={{ backgroundColor: recipe.imageUrl ? undefined : bandColor(recipe.id) }}
      >
        {recipe.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.imageUrl} alt="" className="aspect-[16/9] w-full object-cover" />
        ) : (
          <div className="flex min-h-48 items-end p-6">
            <p className="font-serif text-5xl leading-tight text-white">{recipe.title}</p>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
        <Link href={`/family/${recipe.author.id}`} className="inline-flex items-center gap-2 font-semibold">
          <UserAvatar name={recipe.author.name} imageUrl={recipe.author.imageUrl} className="size-8" />
          {recipe.author.name}
        </Link>
        <span className="text-muted-foreground">Added {formatWhen(recipe.createdAt)}</span>
        {canEdit ? <Badge className="bg-accent text-accent-foreground">You can edit</Badge> : null}
      </div>

      {recipe.categories.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {recipe.categories.map((name) => (
            <Badge key={name}>{name}</Badge>
          ))}
        </div>
      ) : null}
      <h1 className="mt-4 font-serif text-5xl tracking-tight">{recipe.title}</h1>

      <dl className="mt-6 flex flex-wrap gap-6 text-sm">
        {recipe.serves ? (
          <div>
            <dt className="text-muted-foreground">Serves</dt>
            <dd className="font-semibold">{recipe.serves}</dd>
          </div>
        ) : null}
        {recipe.cookingTime ? (
          <div>
            <dt className="text-muted-foreground">Cooking time</dt>
            <dd className="font-semibold">{recipe.cookingTime}</dd>
          </div>
        ) : null}
        {recipe.preheat ? (
          <div>
            <dt className="text-muted-foreground">Preheat oven to</dt>
            <dd className="font-semibold">{/°F$/.test(recipe.preheat) ? recipe.preheat : `${recipe.preheat.match(/\d{1,3}/)?.[0] ?? recipe.preheat}°F`}</dd>
          </div>
        ) : null}
      </dl>

      <div className="no-print mt-6 flex flex-wrap gap-2">
        <form action={toggleLikeAction.bind(null, recipe.id)}>
          <Button type="submit" variant={likes.liked ? "default" : "outline"} size="sm">
            <Heart className={likes.liked ? "fill-current" : undefined} />
            {likes.liked ? "Loved" : "Love this"}
            <span className="tabular-nums">{likes.count}</span>
          </Button>
        </form>
        {canEdit ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/recipes/${recipe.id}/edit`}>
              <Pencil />
              Edit
            </Link>
          </Button>
        ) : null}
        <PrintButton href={`/recipes/${recipe.id}`} />
        {canDelete ? <DeleteRecipeButton action={deleteRecipeAction.bind(null, recipe.id)} /> : null}
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Ingredients</h2>
        <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
          {recipe.ingredients.map((item) => (
            <li key={item.id} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-3 text-sm">
              <span className="tabular-nums text-muted-foreground">
                {[item.amount, item.unit].filter(Boolean).join(" ")}
              </span>
              <span>
                {item.name}
                {item.note ? <span className="text-muted-foreground"> · {item.note}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Method</h2>
        <ol className="mt-4 space-y-4">
          {recipe.steps.map((step, index) => (
            <li key={step.id} className="flex gap-4">
              <span className="font-serif text-3xl text-primary">{index + 1}</span>
              <p className="pt-1 leading-7 whitespace-pre-line">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="no-print mt-10 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-serif text-3xl">Editors</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {recipe.author.name} wrote this
          {recipe.collaborators.length > 0 ? ` and invited ${recipe.collaborators.map((person) => person.name).join(", ")}` : ""}.
          Everyone else can read and comment.
        </p>
        <ul className="mt-4 space-y-2">
          <li className="flex items-center gap-2 text-sm">
            <UserAvatar name={recipe.author.name} imageUrl={recipe.author.imageUrl} className="size-8" />
            <Link href={`/family/${recipe.author.id}`} className="font-semibold">
              {recipe.author.name}
            </Link>
            <Badge>Author</Badge>
          </li>
          {recipe.collaborators.map((person) => (
            <li key={person.id} className="flex items-center gap-2 text-sm">
              <UserAvatar name={person.name} imageUrl={person.imageUrl} className="size-8" />
              <Link href={`/family/${person.id}`} className="font-semibold">
                {person.name}
              </Link>
              <Badge>Editor</Badge>
              {canInvite ? (
                <form action={removeCollaboratorAction.bind(null, recipe.id)}>
                  <input type="hidden" name="userId" value={person.id} />
                  <button type="submit" className="text-xs font-semibold text-destructive">
                    Remove
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {canInvite ? (
          <div className="mt-4">
            <InviteForm action={inviteCollaboratorAction.bind(null, recipe.id)} />
          </div>
        ) : null}
      </section>

      <section className="no-print mt-10">
        <h2 className="font-serif text-3xl">Notes</h2>
        <ul className="mt-4 space-y-4">
          {comments.map((comment) => {
            const mine = canEditComment(actor, { authorId: comment.author.id });
            const removable = canDeleteComment(actor, { authorId: comment.author.id }, recipe.access);
            return (
              <li key={comment.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/family/${comment.author.id}`} className="inline-flex items-center gap-2 text-sm font-semibold">
                    <UserAvatar name={comment.author.name} imageUrl={comment.author.imageUrl} className="size-7" />
                    {comment.author.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {formatWhen(comment.createdAt)}
                    {comment.updatedAt.getTime() - comment.createdAt.getTime() > 1000 ? " · edited" : ""}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap leading-7">{comment.body}</p>
                {mine ? <CommentEditor commentId={comment.id} body={comment.body} action={updateCommentAction} /> : null}
                {removable ? (
                  <form action={deleteCommentAction} className="mt-2">
                    <input type="hidden" name="commentId" value={comment.id} />
                    <button type="submit" className="text-xs font-semibold text-muted-foreground hover:text-destructive">
                      Remove
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="mt-4">
          <CommentForm action={addCommentAction.bind(null, recipe.id)} />
        </div>
      </section>
    </Page>
  );
}
