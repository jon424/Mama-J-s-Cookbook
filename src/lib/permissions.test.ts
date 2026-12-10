import { describe, expect, it } from "vitest";
import {
  canDeleteComment,
  canDeleteRecipe,
  canEditComment,
  canEditRecipe,
  canManageCollaborators,
  recipeRole,
} from "@/lib/permissions";

const author = { id: "author" };
const editor = { id: "editor" };
const member = { id: "member" };
const access = { authorId: "author", collaboratorIds: ["editor"] };

describe("recipe permissions", () => {
  it("lets the author and invited editors change or delete a recipe", () => {
    expect(recipeRole(author, access)).toBe("author");
    expect(recipeRole(editor, access)).toBe("collaborator");
    expect(recipeRole(member, access)).toBe("viewer");
    expect(recipeRole(null, access)).toBeNull();

    expect(canEditRecipe(author, access)).toBe(true);
    expect(canEditRecipe(editor, access)).toBe(true);
    expect(canDeleteRecipe(editor, access)).toBe(true);
    expect(canEditRecipe(member, access)).toBe(false);
    expect(canDeleteRecipe(member, access)).toBe(false);
    expect(canEditRecipe(null, access)).toBe(false);
  });

  it("lets only the creator invite or remove editors", () => {
    expect(canManageCollaborators(author, access)).toBe(true);
    expect(canManageCollaborators(editor, access)).toBe(false);
    expect(canManageCollaborators(member, access)).toBe(false);
  });

  it("lets a commenter edit their note, and the recipe author remove it", () => {
    const comment = { authorId: "member" };
    expect(canEditComment(member, comment)).toBe(true);
    expect(canEditComment(author, comment)).toBe(false);
    expect(canEditComment(editor, comment)).toBe(false);

    expect(canDeleteComment(member, comment, access)).toBe(true);
    expect(canDeleteComment(author, comment, access)).toBe(true);
    expect(canDeleteComment(editor, comment, access)).toBe(false);
    expect(canDeleteComment(null, comment, access)).toBe(false);
  });
});
