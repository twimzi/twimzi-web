"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Container } from "@/components/ui/container";

function getSafeNextPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/update-password";
  }

  return value;
}

export default function AuthCompletePage() {
  const router = useRouter();
  const [message, setMessage] = useState("Verifying your secure link...");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function completeAuthentication() {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const authError = params.get("error");
      const errorDescription = params.get("error_description");
      const next = getSafeNextPath(params.get("next"));

      if (authError) {
        if (!cancelled) {
          setIsError(true);
          setMessage(
            errorDescription ||
              "This authentication link is invalid or has expired. Please request a new one.",
          );
        }
        return;
      }

      if (!code) {
        if (!cancelled) {
          setIsError(true);
          setMessage(
            "The authentication link is incomplete or expired. Please request a new one.",
          );
        }
        return;
      }

      try {
        // Complete PKCE in the browser, where the verifier created when the
        // reset email was requested is available in the browser cookie store.
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) throw error;

        if (cancelled) return;

        // Remove the one-time authorization code from the visible URL/history.
        window.history.replaceState({}, document.title, "/auth/complete");
        router.replace(next);
        router.refresh();
      } catch (error) {
        if (cancelled) return;

        setIsError(true);
        setMessage(
          error instanceof Error
            ? error.message
            : "We couldn't verify this link. Please request a new password reset link.",
        );
      }
    }

    void completeAuthentication();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <Container>
      <main className="flex min-h-[65vh] items-center justify-center py-16">
        <section
          className="w-full max-w-md rounded-3xl border border-[var(--color-border)] bg-white p-8 text-center shadow-[var(--shadow-md)] sm:p-10"
          aria-live="polite"
        >
          <div
            className={`mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold ${
              isError
                ? "bg-red-50 text-red-600"
                : "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
            }`}
          >
            {isError ? "!" : "…"}
          </div>
          <h1 className="text-xl font-bold text-[var(--color-text)]">
            {isError ? "Link verification failed" : "Verifying your link"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
            {message}
          </p>
          {isError ? (
            <Link
              href="/forgot-password"
              className="mt-6 inline-flex rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Request a new reset link
            </Link>
          ) : null}
        </section>
      </main>
    </Container>
  );
}
