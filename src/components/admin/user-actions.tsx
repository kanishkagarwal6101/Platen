"use client";

import { useState } from "react";

export function UserActions({
  userId,
  role,
  status,
}: {
  userId: string;
  role: string;
  status: string;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  async function patch(body: { role?: string; status?: string }) {
    const response = await fetch(`/api/v1/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof (payload as { error?: { message?: string } }).error?.message === "string"
          ? (payload as { error: { message: string } }).error.message
          : "Could not update the user.";
      setNotice(message);
      return;
    }
    window.location.reload();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className="h-11 border border-ink/20 px-3 text-sm"
        onClick={() => void patch({ role: role === "admin" ? "customer" : "admin" })}
      >
        {role === "admin" ? "Make customer" : "Make admin"}
      </button>
      <button
        type="button"
        className="h-11 border border-ink/20 px-3 text-sm"
        onClick={() =>
          void patch({ status: status === "active" ? "disabled" : "active" })
        }
      >
        {status === "active" ? "Disable" : "Enable"}
      </button>
      {notice ? <p className="w-full text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
