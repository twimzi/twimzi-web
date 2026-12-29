"use client";

import { getE164ContactLinks } from "@/lib/phone/contact-links.mjs";
import { MessageCircle, Phone } from "lucide-react";

type Props = {
  phone?: string | null;
  whatsappNumber?: string | null;
};

export function BusinessE164ContactActions({ phone, whatsappNumber }: Props) {
  const { phoneHref, whatsappHref } = getE164ContactLinks(phone, whatsappNumber);

  if (!phoneHref && !whatsappHref) return null;

  return (
    <>
      {phoneHref ? (
        <a
          href={phoneHref}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          aria-label="Call this business"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          Call
        </a>
      ) : null}
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          aria-label="Contact this business on WhatsApp"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp
        </a>
      ) : null}
    </>
  );
}
