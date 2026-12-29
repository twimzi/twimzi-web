"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CircleUserRound,
  Camera,
  Trash2,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { InternationalPhoneField } from "@/components/forms/international-phone-field";
import { getPhoneCountryCode, getPhoneCountryCodeForName, normalizePhoneNumber } from "@/lib/phone/phone-number.mjs";

type AccountForm = {
  fullName: string;
  phone: string;
  email: string;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-light)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]";

function getInitials(name: string, email: string) {
  const source = name.trim() || email.split("@")[0] || "T";
  return source
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function AccountPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [userId, setUserId] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [form, setForm] = useState<AccountForm>({
    fullName: "",
    phone: "",
    email: "",
  });
  const [hasEmailPassword, setHasEmailPassword] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [securityMessage, setSecurityMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!user) {
          window.location.replace("/login?next=%2Faccount");
          return;
        }

        if (!active) return;
        const providers = user.app_metadata?.providers;
        setHasEmailPassword(
          Array.isArray(providers) && providers.includes("email"),
        );
        const metadata = user.user_metadata ?? {};
        const { data: profile } = await supabase.from("profiles").select("full_name,phone,country").eq("id", user.id).maybeSingle();
        const profilePhone = String(profile?.phone ?? metadata.phone ?? "");
        setUserId(user.id);
        setForm({
          fullName: String(profile?.full_name ?? metadata.full_name ?? metadata.name ?? ""),
          phone: profilePhone,
          email: user.email ?? "",
        });
        setPhoneCountryCode(getPhoneCountryCode(profilePhone) ?? getPhoneCountryCodeForName(String(profile?.country ?? "")) ?? "");
        setPhoneTouched(false);
        setAvatarUrl(String(metadata.avatar_url ?? ""));
        setNewEmail(user.email ?? "");
      } catch (error) {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load your account.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAccount();
    return () => {
      active = false;
    };
  }, [supabase]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileMessage("");
    setErrorMessage("");
    if (!form.fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    const phoneInput = form.phone.trim();
    const normalizedPhone = phoneInput
      ? normalizePhoneNumber(phoneInput, phoneInput.startsWith("+") ? undefined : phoneCountryCode)
      : "";
    if (phoneTouched && phoneInput && !normalizedPhone) {
      setErrorMessage("Choose the correct country and enter a valid phone number.");
      return;
    }
    // Safely upgrade legacy national-format values when the account country is known.
    // If parsing is ambiguous, preserve the original value instead of guessing or deleting it.
    const phoneToSave = normalizedPhone || phoneInput;

    setSavingProfile(true);
    try {
      const { data: { user }, error } = await supabase.auth.updateUser({
        data: {
          ...((await supabase.auth.getUser()).data.user?.user_metadata ?? {}),
          full_name: form.fullName.trim(),
          phone: phoneToSave,
          avatar_url: avatarUrl,
        },
      });
      if (error) throw error;
      if (!user) throw new Error("Your profile could not be updated.");
      const { error: profileError } = await supabase.from("profiles").update({
        full_name: form.fullName.trim(),
        phone: phoneToSave,
      }).eq("id", user.id);
      if (profileError) throw profileError;
      setForm((current) => ({ ...current, phone: phoneToSave || "" }));
      setPhoneCountryCode(getPhoneCountryCode(phoneToSave) ?? phoneCountryCode);
      setPhoneTouched(false);
      setProfileMessage("Your personal profile has been updated.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to update your profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setErrorMessage("");
    setProfileMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMessage("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMessage("Your profile photo must be 3 MB or smaller.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again to upload your photo.");

      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${extension}`;
      const { data, error } = await supabase.storage.from("avatars").upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;

      const { data: publicData } = supabase.storage.from("avatars").getPublicUrl(data.path);
      const { error: updateError } = await supabase.auth.updateUser({
        data: { ...(user.user_metadata ?? {}), avatar_url: publicData.publicUrl, avatar_path: data.path },
      });
      if (updateError) {
        await supabase.storage.from("avatars").remove([data.path]);
        throw updateError;
      }

      const oldPath = user.user_metadata?.avatar_path;
      if (typeof oldPath === "string" && oldPath && oldPath !== data.path) {
        await supabase.storage.from("avatars").remove([oldPath]);
      }
      setAvatarUrl(publicData.publicUrl);
      setProfileMessage("Your profile photo has been updated.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to upload your profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function removeAvatar() {
    setUploadingAvatar(true);
    setErrorMessage("");
    setProfileMessage("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again.");
      const oldPath = user.user_metadata?.avatar_path;
      const { error } = await supabase.auth.updateUser({
        data: { ...(user.user_metadata ?? {}), avatar_url: null, avatar_path: null },
      });
      if (error) throw error;
      if (typeof oldPath === "string" && oldPath) {
        const { error: removeError } = await supabase.storage.from("avatars").remove([oldPath]);
        if (removeError) throw removeError;
      }
      setAvatarUrl("");
      setProfileMessage("Your profile photo has been removed.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to remove your profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSecurityMessage("");
    setErrorMessage("");

    if (newPassword.length < 12 ||
        !/[A-Z]/.test(newPassword) ||
        !/[a-z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)) {
      setErrorMessage(
        "Use at least 12 characters, including uppercase, lowercase, a number and a special character.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("The new passwords do not match.");
      return;
    }

    setSavingSecurity(true);
    try {
      if (hasEmailPassword) {
        if (!currentPassword) {
          throw new Error("Enter your current password to confirm this change.");
        }
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: form.email,
          password: currentPassword,
        });
        if (verifyError) throw new Error("Your current password is incorrect.");
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSecurityMessage("Your password has been changed successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to change your password.",
      );
    } finally {
      setSavingSecurity(false);
    }
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSecurityMessage("");
    setErrorMessage("");
    const email = newEmail.trim().toLowerCase();
    if (!email || email === form.email.toLowerCase()) {
      setErrorMessage("Enter a different valid email address.");
      return;
    }

    setSavingSecurity(true);
    try {
      const { error } = await supabase.auth.updateUser({ email });
      if (error) throw error;
      setSecurityMessage(
        "Email change requested. Confirm the verification message sent by Supabase to complete the change.",
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to update your email.",
      );
    } finally {
      setSavingSecurity(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-[70vh] bg-[var(--color-background)] px-4 py-12">
        <div className="mx-auto max-w-4xl animate-pulse space-y-5">
          <div className="h-10 w-64 rounded-xl bg-slate-200" />
          <div className="h-64 rounded-2xl bg-white" />
          <div className="h-64 rounded-2xl bg-white" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--color-background)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Twimzi
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-lg font-bold text-[var(--color-primary-dark)]">
              {getInitials(form.fullName, form.email)}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
                My Account
              </h1>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                Manage your personal details and sign-in security.
              </p>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {profileMessage && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {profileMessage}
          </div>
        )}

        {securityMessage && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {securityMessage}
          </div>
        )}

        <section className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              <CircleUserRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[var(--color-text)]">Personal profile</h2>
              <p className="text-xs text-[var(--color-text-secondary)]">Your personal details are separate from your business listing.</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] text-2xl font-bold text-[var(--color-primary-dark)]">
              {avatarUrl ? (
                <Image src={avatarUrl} alt="Your profile photo" fill sizes="96px" unoptimized className="object-cover" />
              ) : (
                getInitials(form.fullName, form.email)
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-[var(--color-text)]">Profile photo</p>
              <p className="text-xs text-[var(--color-text-secondary)]">JPG, PNG or WebP · maximum 3 MB</p>
              <div className="flex flex-wrap gap-2">
                <label htmlFor="profile-avatar-input" className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-dark)] ${uploadingAvatar ? "pointer-events-none opacity-60" : ""}`}>
                  <Camera className="h-4 w-4" /> {uploadingAvatar ? "Uploading..." : avatarUrl ? "Change photo" : "Upload photo"}
                </label>
                <input id="profile-avatar-input" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={uploadAvatar} disabled={uploadingAvatar} />
                {avatarUrl && (
                  <button type="button" onClick={removeAvatar} disabled={uploadingAvatar} className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] hover:border-red-300 hover:text-red-600 disabled:opacity-60">
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={saveProfile} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-[var(--color-text)]">
                Full name
                <input className={inputClass} value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} autoComplete="name" maxLength={100} required />
              </label>
              <InternationalPhoneField
                id="profile-phone"
                label="Phone number"
                value={form.phone}
                countryCode={phoneCountryCode}
                onValueChange={(value) => { setForm((current) => ({ ...current, phone: value })); setPhoneTouched(true); }}
                onCountryCodeChange={(value) => { setPhoneCountryCode(value); setPhoneTouched(true); }}
              />
            </div>
            <label className="block text-sm font-medium text-[var(--color-text)]">
              Registered email
              <input className={inputClass} value={form.email} readOnly disabled />
              <span className="mt-1 block text-xs font-normal text-[var(--color-text-secondary)]">To change this address, use the Email & sign-in section below.</span>
            </label>
            <div className="flex justify-end">
              <button type="submit" disabled={savingProfile} className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-dark)] disabled:cursor-not-allowed disabled:opacity-60">
                {savingProfile && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {savingProfile ? "Saving..." : "Save profile"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[var(--color-text)]">Login & security</h2>
              <p className="text-xs text-[var(--color-text-secondary)]">Keep your Twimzi account secure.</p>
            </div>
          </div>

          <form onSubmit={changePassword} className="mt-6 space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
              <KeyRound className="h-4 w-4" /> {hasEmailPassword ? "Change password" : "Set an account password"}
            </h3>
            {hasEmailPassword && (
              <label className="block text-sm font-medium text-[var(--color-text)]">
                Current password
                <input className={inputClass} type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
              </label>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-[var(--color-text)]">
                New password
                <input className={inputClass} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={12} required />
              </label>
              <label className="block text-sm font-medium text-[var(--color-text)]">
                Confirm new password
                <input className={inputClass} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={12} required />
              </label>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">At least 12 characters with uppercase, lowercase, a number and a special character. Google sign-in will remain available.</p>
            <div className="flex justify-end">
              <button type="submit" disabled={savingSecurity} className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-dark)] disabled:cursor-not-allowed disabled:opacity-60">
                {savingSecurity && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {savingSecurity ? "Updating..." : hasEmailPassword ? "Change password" : "Set password"}
              </button>
            </div>
          </form>

          <div className="my-6 border-t border-[var(--color-border)]" />

          <form onSubmit={changeEmail} className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
              <Mail className="h-4 w-4" /> Email & sign-in
            </h3>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="block text-sm font-medium text-[var(--color-text)]">
                New email address
                <input className={inputClass} type="email" autoComplete="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} required />
              </label>
              <button type="submit" disabled={savingSecurity} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] disabled:opacity-60">
                {savingSecurity ? "Please wait..." : "Update email"}
              </button>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">Supabase may require confirmation from your current and new email addresses before the change takes effect.</p>
            <Link href="/forgot-password" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)] hover:underline">
              <LockKeyhole className="h-4 w-4" /> Forgot your password?
            </Link>
          </form>
        </section>

        <section className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-[var(--color-text)]">My businesses</h2>
                <p className="text-xs text-[var(--color-text-secondary)]">Manage your public business profile separately.</p>
              </div>
            </div>
            <Link href="/businesses/dashboard" className="inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)]">
              Open business dashboard
            </Link>
          </div>
        </section>

        <p className="px-1 text-xs text-[var(--color-text-secondary)]">
          Account ID: <span className="select-all font-mono">{userId}</span> · Need help? <Link href="/privacy-policy" className="font-semibold text-[var(--color-primary)] hover:underline">Privacy & account information</Link>
        </p>
      </div>
    </main>
  );
}
