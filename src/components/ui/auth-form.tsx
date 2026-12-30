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
        <label key={field.name} className="flex flex-col gap-1.5 text-sm text-muted">
          {field.label}
          <input
            name={field.name}
            type={field.type}
            autoComplete={field.autoComplete}
            required={field.required ?? true}
            className="field"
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
        className="btn btn-primary mt-2 min-h-12"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
