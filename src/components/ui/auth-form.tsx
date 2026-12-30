"use client";

import { useActionState } from "react";
import type { AuthFormState } from "@/lib/auth-form-state";

const initial: AuthFormState = { error: null, message: null };

type Field = {
  name: string;
  label: string;
  type: string;
  autoComplete: string;
  required?: boolean;
};

export function AuthForm({
  action,
  fields,
  submitLabel,
  nextPath,
}: {
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  fields: Field[];
  submitLabel: string;
  nextPath?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
      {fields.map((field) => (
        <label key={field.name} className="flex flex-col gap-1 text-sm text-ink">
          {field.label}
          <input
            name={field.name}
            type={field.type}
            autoComplete={field.autoComplete}
            required={field.required ?? true}
            className="h-11 rounded-[3px] border border-ink/20 bg-surface px-3 text-base text-ink"
          />
        </label>
      ))}
      {state.error ? (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="text-sm text-ok" role="status">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
