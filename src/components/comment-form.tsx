"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { initialActionState, type ActionState } from "@/lib/action-state";

export function CommentForm({
  action,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-3">
      <Textarea name="body" aria-label="Comment" placeholder="Write a comment about this recipe." required />
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Posting…" : "Post note"}
      </Button>
    </form>
  );
}

export function CommentEditor({
  commentId,
  body,
  action,
}: {
  commentId: string;
  body: string;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-primary">Edit</summary>
      <form action={formAction} className="mt-2 space-y-2">
        <input type="hidden" name="commentId" value={commentId} />
        <Textarea name="body" defaultValue={body} aria-label="Edit comment" />
        {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
        <Button type="submit" size="sm" disabled={pending}>
          Save note
        </Button>
      </form>
    </details>
  );
}
