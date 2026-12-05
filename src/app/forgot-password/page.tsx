"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

type RecoveryStep = "email" | "otp" | "password" | "complete";

export default function ForgotPassword() {
  const supabase = createSupabaseBrowserClient();

  const [step, setStep] = useState<RecoveryStep>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  function validatePassword(value: string): string | null {
    if (value.length < 12) return "Password must contain at least 12 characters.";
    if (!/[A-Z]/.test(value)) return "Password must contain at least one uppercase letter.";
    if (!/[a-z]/.test(value)) return "Password must contain at least one lowercase letter.";
    if (!/[0-9]/.test(value)) return "Password must contain at least one number.";
    if (!/[^A-Za-z0-9]/.test(value)) return "Password must contain at least one special character.";
    return null;
  }

  async function sendRecoveryCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    setIsLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);
    setIsLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setEmail(trimmedEmail);
    setStep("otp");
    setSuccessMessage("If an account exists for this email, a 6-digit password reset code has been sent. Check your inbox and spam folder.");
  }

  async function verifyRecoveryCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!/^\\d{6}$/.test(otp)) {
      setErrorMessage("Enter the 6-digit verification code.");
      return;
    }

    setIsLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: "recovery",
    });
    setIsLoading(false);

    if (error) {
      setErrorMessage("That code is invalid or expired. Check the code or request a new one.");
      return;
    }

    setStep("password");
    setOtp("");
    setSuccessMessage("Email verified. Create your new password.");
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const validationError = validatePassword(password);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setErrorMessage(error.message);
      setIsLoading(false);
      return;
    }

    await supabase.auth.signOut();
    setIsLoading(false);
    setStep("complete");
  }

  async function resendCode() {
    setErrorMessage("");
    setSuccessMessage("");
    setOtp("");
    setIsLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setIsLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setSuccessMessage("A new password reset code has been requested. Check your inbox.");
  }

  const heading = {
    email: "Forgot your password?",
    otp: "Verify your email",
    password: "Create a new password",
    complete: "Password updated",
  }[step];

  const description = {
    email: "Enter the email address associated with your Twimzi account. We’ll send you a one-time verification code.",
    otp: `Enter the 6-digit code sent to ${email}.`,
    password: "Your email is verified. Choose a strong new password for your Twimzi account.",
    complete: "Your password has been changed successfully. You can now sign in using your new password.",
  }[step];

  return (
    <Container>
      <div className="flex min-h-[650px] items-center justify-center py-16">
        <div className="w-full max-w-md rounded-3xl border border-[var(--color-border)] bg-white p-8 shadow-[var(--shadow-md)] sm:p-10">
          <div className="text-center">
            <Image
              src="/twimzi-logo.png"
              alt="Twimzi"
              width={769}
              height={650}
              priority
              className="mx-auto h-20 w-auto object-contain"
            />
            <h1 className="mt-5 text-2xl font-bold text-[var(--color-text)]">{heading}</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">{description}</p>
          </div>

          {errorMessage ? (
            <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          ) : null}

          {successMessage ? (
            <div role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm leading-6 text-green-700">
              {successMessage}
            </div>
          ) : null}

          {step === "email" ? (
            <form onSubmit={sendRecoveryCode} className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]"
                />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Sending code..." : "Send verification code"}
              </Button>
            </form>
          ) : null}

          {step === "otp" ? (
            <form onSubmit={verifyRecoveryCode} className="mt-8 space-y-5">
              <div>
                <label htmlFor="recovery-otp" className="mb-2 block text-sm font-semibold">6-digit verification code</label>
                <input
                  id="recovery-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\\D/g, "").slice(0, 6))}
                  placeholder="Enter code"
                  required
                  className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-center text-xl tracking-[0.4em] outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]"
                />
              </div>
              <Button type="submit" disabled={isLoading || otp.length !== 6} className="w-full">
                {isLoading ? "Verifying..." : "Verify code"}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={resendCode} disabled={isLoading} className="font-semibold text-[var(--color-primary)] hover:underline">
                  Resend code
                </button>
                <button type="button" onClick={() => { setStep("email"); setOtp(""); setErrorMessage(""); setSuccessMessage(""); }} className="text-[var(--color-text-muted)] hover:underline">
                  Change email
                </button>
              </div>
            </form>
          ) : null}

          {step === "password" ? (
            <form onSubmit={updatePassword} className="mt-8 space-y-5">
              <div>
                <label htmlFor="new-password" className="mb-2 block text-sm font-semibold">New password</label>
                <div className="relative">
                  <input
                    id="new-password"
                    name="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your new password"
                    required
                    className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 pr-20 outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]"
                  />
                  <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-secondary)]" aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-5 text-[var(--color-text-muted)]">
                  Minimum 12 characters, including uppercase, lowercase, a number and a special character.
                </p>
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-2 block text-sm font-semibold">Confirm new password</label>
                <input
                  id="confirm-password"
                  name="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Re-enter your new password"
                  required
                  className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]"
                />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? "Updating password..." : "Set new password"}
              </Button>
            </form>
          ) : null}

          {step === "complete" ? (
            <div className="mt-8">
              <Link href="/login?reset=success" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[image:var(--color-primary-gradient)] px-[30px] py-[14px] text-sm font-bold text-white shadow-[var(--shadow-primary)] transition-all hover:brightness-110">Continue to login</Link>
            </div>
          ) : null}

          {step !== "complete" ? (
            <div className="mt-7 text-center text-sm text-[var(--color-text-muted)]">
              Remember your password?{" "}
              <Link href="/login" className="font-semibold text-[var(--color-primary)] hover:underline">
                Back to login
              </Link>
            </div>
          ) : null}

          {step === "email" ? (
            <div className="mt-5 text-center text-xs leading-5 text-[var(--color-text-muted)]">
              Need an account?{" "}
              <Link href="/register" className="font-semibold text-[var(--color-text)] hover:underline">Create one</Link>
            </div>
          ) : null}
        </div>
      </div>
    </Container>
  );
}
