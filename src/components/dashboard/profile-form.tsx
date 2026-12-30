"use client";

import { useState } from "react";

type Address = {
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
};

export function ProfileForm({
  fullName,
  phone,
  email,
  status,
  memberSince,
  billing,
  vatNumber,
}: {
  fullName: string;
  phone: string;
  email: string;
  status: string;
  memberSince: string;
  billing: Address;
  vatNumber: string;
}) {
  const [name, setName] = useState(fullName);
  const [phoneValue, setPhoneValue] = useState(phone);
  const [address, setAddress] = useState(billing);
  const [vat, setVat] = useState(vatNumber);
  const [notice, setNotice] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function save() {
    setNotice(null);
    setOk(false);
    const response = await fetch("/api/v1/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: name,
        phone: phoneValue,
        billingAddress: address,
        vatNumber: vat,
      }),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not save the profile.";
      setNotice(message);
      return;
    }
    setOk(true);
  }

  return (
    <form
      className="grid gap-3 border border-ink/15 bg-surface p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2 className="text-xl text-ink">Account and profile</h2>
      <p className="text-sm text-muted">
        Status {status}. Member since {memberSince.slice(0, 10)}. Role and status
        cannot be changed here.
      </p>
      <label className="text-sm">
        Name
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="text-sm">
        Email
        <input className="mt-1 h-11 w-full border border-ink/20 px-2" value={email} readOnly />
      </label>
      <label className="text-sm">
        Phone
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={phoneValue}
          onChange={(event) => setPhoneValue(event.target.value)}
        />
      </label>
      <label className="text-sm">
        Address
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={address.line1}
          onChange={(event) => setAddress({ ...address, line1: event.target.value })}
        />
      </label>
      <label className="text-sm">
        Address line 2
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={address.line2}
          onChange={(event) => setAddress({ ...address, line2: event.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          City
          <input
            className="mt-1 h-11 w-full border border-ink/20 px-2"
            value={address.city}
            onChange={(event) => setAddress({ ...address, city: event.target.value })}
          />
        </label>
        <label className="text-sm">
          Postcode
          <input
            className="mt-1 h-11 w-full border border-ink/20 px-2"
            value={address.postcode}
            onChange={(event) => setAddress({ ...address, postcode: event.target.value })}
          />
        </label>
        <label className="text-sm">
          Country
          <input
            className="mt-1 h-11 w-full border border-ink/20 px-2"
            value={address.country}
            onChange={(event) => setAddress({ ...address, country: event.target.value })}
          />
        </label>
      </div>
      <label className="text-sm">
        VAT number
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={vat}
          onChange={(event) => setVat(event.target.value)}
        />
      </label>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      {ok ? <p className="text-sm text-ok">Saved.</p> : null}
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
      >
        Save profile
      </button>
    </form>
  );
}
