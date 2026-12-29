"use client";

import { useMemo } from "react";
import { getPhoneCountryOptions } from "@/lib/phone/phone-number.mjs";

type Props = {
  id: string;
  label: string;
  value: string;
  countryCode: string;
  onValueChange: (value: string) => void;
  onCountryCodeChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
};

const inputClass = "min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10";

export function InternationalPhoneField({
  id, label, value, countryCode, onValueChange, onCountryCodeChange, required = false, disabled = false,
}: Props) {
  const countries = useMemo(() => getPhoneCountryOptions(), []);
  const selected = countries.find((item) => item.countryCode === countryCode);

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">{label}{required ? " *" : ""}</label>
      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] gap-2">
        <select
          aria-label={label + " country calling code"}
          value={countryCode}
          onChange={(event) => onCountryCodeChange(event.target.value)}
          disabled={disabled}
          required={required}
          className={inputClass}
        >
          <option value="">Country code</option>
          {countries.map((item) => (
            <option key={item.countryCode} value={item.countryCode}>
              {item.countryName} (+{item.callingCode})
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder={selected ? "Number for +" + selected.callingCode : "Enter phone number"}
          autoComplete="tel"
          inputMode="tel"
          required={required}
          disabled={disabled}
          className={inputClass}
        />
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Select the country for this number. Twimzi validates its national numbering plan and saves it in international E.164 format.
      </p>
    </div>
  );
}
