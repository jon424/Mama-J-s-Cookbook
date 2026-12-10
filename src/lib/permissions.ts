export type Actor = {
  id: string;
};

export type RecipeAccess = {
  authorId: string;
  collaboratorIds: readonly string[];
};

export type RecipeRole = "author" | "collaborator" | "viewer";

export function recipeRole(actor: Actor | null, access: RecipeAccess): RecipeRole | null {
  if (!actor) return null;
  if (actor.id === access.authorId) return "author";
  if (access.collaboratorIds.includes(actor.id)) return "collaborator";
  return "viewer";
}

export function canEditRecipe(actor: Actor | null, access: RecipeAccess): boolean {
  const role = recipeRole(actor, access);
  return role === "author" || role === "collaborator";
}

export function canDeleteRecipe(actor: Actor | null, access: RecipeAccess): boolean {
  return canEditRecipe(actor, access);
}

export function canManageCollaborators(actor: Actor | null, access: RecipeAccess): boolean {
  return recipeRole(actor, access) === "author";
}

export function canComment(actor: Actor | null): boolean {
  return actor !== null;
}

export function canEditComment(actor: Actor | null, comment: { authorId: string }): boolean {
  return actor !== null && actor.id === comment.authorId;
}

export function canDeleteComment(
  actor: Actor | null,
  comment: { authorId: string },
  access: RecipeAccess,
): boolean {
  if (!actor) return false;
  if (actor.id === comment.authorId) return true;
  return actor.id === access.authorId;
}
