/* eslint-disable @next/next/no-img-element */
"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ImagePlus,
  UploadCloud,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { StructuredData } from "@/components/seo/structured-data";
import { PageHero } from "@/components/ui/page-hero";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { optimizeImageForUpload } from "@/lib/media/optimize-image";
import { getAnalyticsAttribution, getAnalyticsSessionId, setAnalyticsSessionId, trackAnalyticsEvent, trackRegistrationDiagnostic } from "@/lib/analytics";

type MediaKind = "logo" | "cover" | "gallery";

type SelectedImage = {
  file: File;
  preview: string;
};

const MAX_GALLERY_IMAGES = 6;

function isBlockedFyiEmail(value: string): boolean {
  return /@[^@]+\.fyi$/i.test(value.trim());
}

const BLOCKED_FYI_EMAIL_MESSAGE = "Email addresses ending in .fyi are not accepted on Twimzi. Please use another email address.";

function revokePreview(preview: string) {
  URL.revokeObjectURL(preview);
}

function parseTagList(value: string, hashtags = false): string[] {
  return Array.from(new Set(value.split(",").map((item) => {
    const trimmed = item.trim().replace(/^#+/, "");
    return hashtags ? trimmed.toLowerCase() : trimmed;
  }).filter(Boolean))).slice(0, 20);
}

const registrationFaqs = [
  {
    "question": "What is Twimzi?",
    "answer": "Twimzi is a global B2B and local-business discovery platform operated by Fateh Globalink from Ludhiana, India. Businesses worldwide can submit a profile, while customers and business buyers can discover published manufacturers, traders, wholesalers, distributors, shops, service providers, products and offers in the locations represented on the platform."
  },
  {
    "question": "Is a business listing on Twimzi free?",
    "answer": "Yes. Businesses can create and submit a free business profile on Twimzi. A free listing does not guarantee enquiries, leads, sales or search rankings."
  },
  {
    "question": "How do I register my business online on Twimzi?",
    "answer": "Open the Add Your Business page, sign in with Google or verify your email using a six-digit code, then complete the business details and address. GPS and photos are optional. Submit the profile for review."
  },
  {
    "question": "Who can list a business on Twimzi?",
    "answer": "Local shops, cafés, restaurants, salons, boutiques, hotels, manufacturers, traders, wholesalers, distributors, professionals and service providers can submit a business profile, subject to platform review and eligibility."
  },
  {
    "question": "How can customers contact my business?",
    "answer": "Customers can use the contact options published on your approved business profile. These may include your business phone number, website or WhatsApp contact where available and provided by your business."
  },
  {
    "question": "How long does business registration take?",
    "answer": "The time depends on how quickly you complete your business details and account verification. Submitted profiles are subject to review before public listing, and approval time can vary."
  }
] as const;

const registrationFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: registrationFaqs.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function AddBusiness() {

  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [availableCategories, setAvailableCategories] = useState<Array<{ id: string; category_name: string }>>([]);
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("India");
  const [postalCode, setPostalCode] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<Array<{ label: string; street: string; city: string; state: string; country: string; postcode: string; latitude: number; longitude: number }>>([]);
  const [addressSearchLoading, setAddressSearchLoading] = useState(false);
  const addressSearchRequestRef = useRef(0);
  const pincodeRequestRef = useRef(0);
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [authUser, setAuthUser] = useState<{ id: string; email?: string } | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [signupOtp, setSignupOtp] = useState("");
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const formRef = useRef<HTMLFormElement>(null);
  const [leadCaptureConsent, setLeadCaptureConsent] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const TERMS_VERSION = "2026-12-19";
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");

  const [logo, setLogo] = useState<SelectedImage | null>(null);
  const [cover, setCover] = useState<SelectedImage | null>(null);
  const [gallery, setGallery] = useState<SelectedImage[]>([]);

  const [loading, setLoading] = useState(false);
  // Keep the created business ID if a later media upload fails, so retrying
  // the form resumes the same business instead of creating a duplicate.
  const [createdBusinessId, setCreatedBusinessId] = useState<string | null>(null);
  const registrationStartedRef = useRef(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    void supabase.rpc("get_public_categories").then(({ data, error }) => {
      if (!active || error || !Array.isArray(data)) return;
      setAvailableCategories(data as Array<{ id: string; category_name: string }>);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let active = true;
    const syncUser = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (active) {
          setAuthUser(user ? { id: user.id, email: user.email } : null);
          if (user) {
            setCurrentStep(user.user_metadata?.twimzi_terms_version === TERMS_VERSION ? 2 : 1);
            if (user.email) { setAuthEmail(user.email); setContactEmail((current) => current || user.email || ""); }
          }
        }
      } catch {
        if (active) setAuthUser(null);
      }
    };
    void syncUser();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      if (session?.user) {
        setCurrentStep(session.user.user_metadata?.twimzi_terms_version === TERMS_VERSION ? 2 : 1);
        if (session.user.email) { setAuthEmail(session.user.email); setContactEmail((current) => current || session.user.email || ""); }
      }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function sendEmailOtp() {
    const email = authEmail.trim().toLowerCase();
    if (isBlockedFyiEmail(email)) { setErrorMessage(BLOCKED_FYI_EMAIL_MESSAGE); return; }
    if (!termsAccepted) { setErrorMessage("Please accept the Terms & Conditions and Privacy Policy before continuing."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErrorMessage("Enter a valid email address."); return; }
    setOtpLoading(true); setErrorMessage(""); setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: {
            twimzi_terms_accepted: true,
            twimzi_terms_version: TERMS_VERSION,
            twimzi_terms_accepted_at: new Date().toISOString(),
            twimzi_privacy_policy_version: TERMS_VERSION,
          },
        },
      });
      if (error) throw error;
      setAuthEmail(email); setContactEmail((current) => current || email); setSignupOtpSent(true); setSignupOtp("");
      setMessage("A 6-digit verification code has been sent to your email.");
      void trackAnalyticsEvent("business_registration_auth_required", { step_name: "email_otp" });
      void trackRegistrationDiagnostic({ eventName: "business_registration_otp_sent", stage: "email_otp" });
    } catch (error) {
      const message = extractSupabaseError(error); setErrorMessage(message);
      void trackRegistrationDiagnostic({ eventName: "business_registration_auth_failed", stage: "email_otp", errorMessage: message });
    } finally { setOtpLoading(false); }
  }

  async function verifyEmailOtp() {
    if (signupOtp.length !== 6) return;
    setOtpLoading(true); setErrorMessage(""); setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.verifyOtp({ email: authEmail.trim().toLowerCase(), token: signupOtp, type: "email" });
      if (error) throw error;
      if (!data.user) throw new Error("Email verified, but no account session was returned. Please try signing in again.");
      const { data: updated, error: consentError } = await supabase.auth.updateUser({
        data: {
          twimzi_terms_accepted: true,
          twimzi_terms_version: TERMS_VERSION,
          twimzi_terms_accepted_at: new Date().toISOString(),
          twimzi_privacy_policy_version: TERMS_VERSION,
        },
      });
      if (consentError || !updated.user) throw consentError || new Error("Unable to save your legal acceptance. Please try again.");
      const accountEmail = updated.user.email?.trim().toLowerCase();
      if (!accountEmail) throw new Error("Your verified account email is unavailable.");
      if (isBlockedFyiEmail(accountEmail)) throw new Error(BLOCKED_FYI_EMAIL_MESSAGE);
      const { error: profileError } = await supabase.from("profiles").update({ username: accountEmail }).eq("id", updated.user.id);
      if (profileError) throw new Error("Your account was verified, but we could not save your email as the account username. Please retry.");
      setAuthUser({ id: updated.user.id, email: updated.user.email });
      setContactEmail((current) => current || data.user?.email || authEmail.trim());
      setCurrentStep(2); setSignupOtpSent(false); setSignupOtp("");
      setMessage("Email verified. Continue with your business details.");
      void trackAnalyticsEvent("business_registration_step_completed", { step_name: "account_verified" });
    } catch (error) { setErrorMessage(extractSupabaseError(error)); }
    finally { setOtpLoading(false); }
  }

  async function acceptTermsForSignedInUser() {
    if (!termsAccepted) { setErrorMessage("Please accept the Terms & Conditions and Privacy Policy to continue."); return; }
    setOtpLoading(true); setErrorMessage(""); setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.updateUser({
        data: {
          twimzi_terms_accepted: true,
          twimzi_terms_version: TERMS_VERSION,
          twimzi_terms_accepted_at: new Date().toISOString(),
          twimzi_privacy_policy_version: TERMS_VERSION,
        },
      });
      if (error || !data.user) throw error || new Error("Unable to save your acceptance. Please try again.");
      const accountEmail = data.user.email?.trim().toLowerCase();
      if (!accountEmail) throw new Error("Your verified account email is unavailable.");
      if (isBlockedFyiEmail(accountEmail)) throw new Error(BLOCKED_FYI_EMAIL_MESSAGE);
      const { error: profileError } = await supabase.from("profiles").update({ username: accountEmail }).eq("id", data.user.id);
      if (profileError) throw new Error("Your acceptance was saved, but we could not save your email as the account username. Please retry.");
      setAuthUser({ id: data.user.id, email: data.user.email });
      setCurrentStep(2);
      setMessage("Acceptance saved. Continue with your business details.");
    } catch (error) {
      setErrorMessage(extractSupabaseError(error));
    } finally {
      setOtpLoading(false);
    }
  }

  async function continueWithGoogle() {
    setErrorMessage("");
    setMessage("");
    if (!termsAccepted) { setErrorMessage("Please accept the Terms & Conditions and Privacy Policy before continuing."); return; }
    try {
      const supabase = createSupabaseBrowserClient();
      window.localStorage.setItem("twimzi-business-registration-draft", JSON.stringify({
        analyticsSessionId: getAnalyticsSessionId(),
        termsAccepted: true,
        businessName, businessType, contactName, contactEmail, leadCaptureConsent,
        addressLine1, addressLine2, landmark, city, state, country, postalCode,
        latitude, longitude, description, keywords, hashtags, phone, website,
      }));
      const redirectTo = new URL("/auth/callback", window.location.origin);
      redirectTo.searchParams.set("next", "/add-business");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: redirectTo.toString(), queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
    } catch (error) {
      const message = extractSupabaseError(error);
      setErrorMessage(message);
      void trackAnalyticsEvent("business_registration_auth_failed", { step_name: "google_oauth_start" });
      void trackRegistrationDiagnostic({ eventName: "business_registration_auth_failed", stage: "google_oauth_start", errorMessage: message });
    }
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        // localStorage is shared with the tab opened by an email-verification link.
        const saved =
          window.localStorage.getItem("twimzi-business-registration-draft") ??
          window.sessionStorage.getItem("twimzi-business-registration-draft");
        if (!saved) return;

        const draft = JSON.parse(saved) as Record<string, unknown>;
        const savedAt = typeof draft.savedAt === "number" ? draft.savedAt : Date.now();
        if (typeof draft.analyticsSessionId === "string") setAnalyticsSessionId(draft.analyticsSessionId);
        if (Date.now() - savedAt > 24 * 60 * 60 * 1000) {
          window.localStorage.removeItem("twimzi-business-registration-draft");
          window.sessionStorage.removeItem("twimzi-business-registration-draft");
          return;
        }
        if (typeof draft.businessName === "string") setBusinessName(draft.businessName);
        if (typeof draft.businessType === "string") setBusinessType(draft.businessType);
        if (typeof draft.addressLine1 === "string") setAddressLine1(draft.addressLine1);
        if (typeof draft.addressLine2 === "string") setAddressLine2(draft.addressLine2);
        if (typeof draft.landmark === "string") setLandmark(draft.landmark);
        if (typeof draft.city === "string") setCity(draft.city);
        if (typeof draft.state === "string") setState(draft.state);
        if (typeof draft.country === "string") setCountry(draft.country);
        if (typeof draft.postalCode === "string") setPostalCode(draft.postalCode);
        if (typeof draft.description === "string") setDescription(draft.description);
        if (typeof draft.keywords === "string") setKeywords(draft.keywords);
        if (typeof draft.hashtags === "string") setHashtags(draft.hashtags);
        if (typeof draft.contactName === "string") setContactName(draft.contactName);
        if (typeof draft.contactEmail === "string") setContactEmail(draft.contactEmail);
        if (draft.leadCaptureConsent === true) setLeadCaptureConsent(true);
        if (draft.termsAccepted === true) setTermsAccepted(true);
        if (typeof draft.phone === "string") setPhone(draft.phone);
        if (typeof draft.website === "string") setWebsite(draft.website);
        if (typeof draft.latitude === "number") setLatitude(draft.latitude);
        if (typeof draft.longitude === "number") setLongitude(draft.longitude);
        window.localStorage.removeItem("twimzi-business-registration-draft");
        window.sessionStorage.removeItem("twimzi-business-registration-draft");
        setMessage("Your saved business details have been restored. You can continue your registration.");
      } catch {
        window.localStorage.removeItem("twimzi-business-registration-draft");
        window.sessionStorage.removeItem("twimzi-business-registration-draft");
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!leadCaptureConsent) return;
    const hasEnteredDetails = [businessName, businessType, contactName, contactEmail, phone, addressLine1, city, state].some((value) => value.trim());
    if (!hasEnteredDetails) return;

    const timeoutId = window.setTimeout(() => {
      const supabase = createSupabaseBrowserClient();
      const attribution = getAnalyticsAttribution();
      void supabase.rpc("capture_business_registration_lead", {
        p_session_id: getAnalyticsSessionId(),
        p_consent: true,
        p_submitted: false,
        p_source: attribution.first_touch_source ?? attribution.utm_source ?? null,
        p_medium: attribution.utm_medium ?? null,
        p_campaign: attribution.utm_campaign ?? null,
        p_payload: {
          business_name: businessName, business_type: businessType,
          contact_name: contactName, contact_email: contactEmail, phone,
          website, address_line_1: addressLine1, address_line_2: addressLine2,
          landmark, city, state, country, postal_code: postalCode,
          description, keywords, hashtags,
        },
      });
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [leadCaptureConsent, businessName, businessType, contactName, contactEmail, phone, website, addressLine1, addressLine2, landmark, city, state, country, postalCode, description, keywords, hashtags]);

  const totalSelectedImages = useMemo(
    () => gallery.length + (logo ? 1 : 0) + (cover ? 1 : 0),
    [cover, gallery.length, logo],
  );

  function selectSingleImage(
    file: File | undefined,
    kind: "logo" | "cover",
  ) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Logo and cover images must be 5 MB or smaller.");
      return;
    }

    setErrorMessage("");

    const selected = {
      file,
      preview: URL.createObjectURL(file),
    };

    if (kind === "logo") {
      setLogo((current) => {
        if (current) revokePreview(current.preview);
        return selected;
      });
    } else {
      setCover((current) => {
        if (current) revokePreview(current.preview);
        return selected;
      });
    }
  }

  function selectGalleryImages(files: FileList | null) {
    if (!files) return;

    const incoming = Array.from(files).filter((file) =>
      file.type.startsWith("image/"),
    );

    if (incoming.length === 0) {
      setErrorMessage("Please select image files.");
      return;
    }

    const oversized = incoming.find(
      (file) => file.size > 10 * 1024 * 1024,
    );

    if (oversized) {
      setErrorMessage("Each gallery image must be 10 MB or smaller.");
      return;
    }

    const remaining = MAX_GALLERY_IMAGES - gallery.length;

    if (remaining <= 0) {
      setErrorMessage(
        `You can add up to ${MAX_GALLERY_IMAGES} gallery images.`,
      );
      return;
    }

    const accepted = incoming.slice(0, remaining);

    if (accepted.length < incoming.length) {
      setErrorMessage(
        `Only ${MAX_GALLERY_IMAGES} gallery images are allowed.`,
      );
    } else {
      setErrorMessage("");
    }

    setGallery((current) => [
      ...current,
      ...accepted.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  }

  function removeGalleryImage(index: number) {
    setGallery((current) => {
      const target = current[index];

      if (target) {
        revokePreview(target.preview);
      }

      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function clearSingleImage(kind: "logo" | "cover") {
    if (kind === "logo") {
      setLogo((current) => {
        if (current) revokePreview(current.preview);
        return null;
      });
    } else {
      setCover((current) => {
        if (current) revokePreview(current.preview);
        return null;
      });
    }
  }

  async function uploadImage(
    supabase: ReturnType<typeof createSupabaseBrowserClient>,
    businessId: string,
    kind: MediaKind,
    selected: SelectedImage,
  ) {
    const formData = new FormData();

    formData.append("business_id", businessId);
    formData.append("kind", kind);
    const optimizedFile = await optimizeImageForUpload(selected.file);
    formData.append("file", optimizedFile);

    formData.append(
      "alt_text",
      kind === "logo"
        ? `${businessName.trim()} logo`
        : kind === "cover"
          ? `${businessName.trim()} cover image`
          : `${businessName.trim()} gallery image`,
    );

    const { data, error } = await supabase.functions.invoke(
      "upload-media",
      {
        body: formData,
      },
    );

    if (error) {
      const functionError = error as {
        message?: string;
        context?: Response;
      };

      if (functionError.context instanceof Response) {
        try {
          const responseBody = (await functionError.context.clone().json()) as {
            error?: string;
            message?: string;
          };

          const detailedError =
            responseBody.error?.trim() || responseBody.message?.trim();

          if (detailedError) {
            throw new Error(detailedError);
          }
        } catch (responseError) {
          if (responseError instanceof Error && responseError.message) {
            throw responseError;
          }
        }
      }

      throw new Error(
        functionError.message?.trim() ||
          "Unable to upload the selected image. Please try again.",
      );
    }

    if (!data?.success) {
      throw new Error(data?.error || "Unable to upload image.");
    }
  }


  async function useCurrentLocation() {
    setErrorMessage("");
    setMessage("");
    setLocationLoading(true);

    try {
      if (!navigator.geolocation) {
        throw new Error("Location is not supported by this browser.");
      }

      if (navigator.permissions?.query) {
        const permission = await navigator.permissions.query({
          name: "geolocation",
        });

        if (permission.state === "denied") {
          throw new Error(
            "Location access is blocked for this site. Open your browser site settings, set Location to Allow, then click Use Current Location again.",
          );
        }
      }

      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });

      const nextLatitude = position.coords.latitude;
      const nextLongitude = position.coords.longitude;

      setLatitude(nextLatitude);
      setLongitude(nextLongitude);

      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(nextLatitude)}&longitude=${encodeURIComponent(nextLongitude)}&localityLanguage=en`,
      );

      if (!response.ok) {
        throw new Error(
          "GPS location was captured, but the address could not be determined. Please enter the address manually.",
        );
      }

      const data = (await response.json()) as {
        locality?: string;
        city?: string;
        principalSubdivision?: string;
        countryName?: string;
        postcode?: string;
        localityInfo?: { informative?: Array<{ name?: string }> };
      };

      const detectedCity = data.city || data.locality || "";
      const detectedState = data.principalSubdivision || "";
      const detectedCountry = data.countryName || "India";
      const detectedPostalCode = data.postcode || "";

      const informative =
        data.localityInfo?.informative
          ?.map((item) => item.name?.trim())
          .filter((item): item is string => Boolean(item)) ?? [];

      const addressParts = Array.from(
        new Set(
          informative.filter(
            (item) =>
              item !== detectedCity &&
              item !== detectedState &&
              item !== detectedCountry &&
              item !== detectedPostalCode,
          ),
        ),
      );

      setAddressLine1(
        addressParts.slice(0, 2).join(", ") ||
          [detectedCity, detectedState].filter(Boolean).join(", "),
      );
      setCity(detectedCity);
      setState(detectedState);
      setCountry(detectedCountry);
      if (detectedPostalCode) setPostalCode(detectedPostalCode);

      setMessage(
        "Current location captured successfully. Please verify the address before submitting.",
      );
    } catch (error) {
      let message = "Unable to detect your location.";

      if (error instanceof GeolocationPositionError) {
        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location access is blocked or was denied. Please set Location to Allow in your browser site settings, then try again.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message =
            "Your current location is unavailable. Please enter the address manually.";
        } else if (error.code === error.TIMEOUT) {
          message =
            "Location detection timed out. Please try again or enter the address manually.";
        }
      } else if (error instanceof Error) {
        message = error.message;
      }

      setErrorMessage(message);
    } finally {
      setLocationLoading(false);
    }
  }

  useEffect(() => {
    const query = addressLine1.trim();
    const requestId = ++addressSearchRequestRef.current;
    if (query.length < 3) { setAddressSuggestions([]); setAddressSearchLoading(false); return; }
    const timeoutId = window.setTimeout(async () => {
      setAddressSearchLoading(true);
      try {
        const response = await fetch(`/api/location/search?q=${encodeURIComponent(query)}`, { headers: { Accept: "application/json" }, cache: "no-store" });
        const result = await response.json() as { suggestions?: Array<{ label: string; street: string; city: string; state: string; country: string; postcode: string; latitude: number; longitude: number }> };
        if (requestId === addressSearchRequestRef.current) setAddressSuggestions(Array.isArray(result.suggestions) ? result.suggestions : []);
      } catch {
        if (requestId === addressSearchRequestRef.current) setAddressSuggestions([]);
      } finally {
        if (requestId === addressSearchRequestRef.current) setAddressSearchLoading(false);
      }
    }, 350);
    return () => window.clearTimeout(timeoutId);
  }, [addressLine1]);

  function selectAddressSuggestion(suggestion: { label: string; street: string; city: string; state: string; country: string; postcode: string; latitude: number; longitude: number }) {
    setAddressLine1(suggestion.street || suggestion.label);
    if (suggestion.city) setCity(suggestion.city);
    if (suggestion.state) setState(suggestion.state);
    if (suggestion.country) setCountry(suggestion.country);
    if (suggestion.postcode) setPostalCode(suggestion.postcode);
    setLatitude(suggestion.latitude);
    setLongitude(suggestion.longitude);
    setAddressSuggestions([]);
    setMessage("Address selected. Please verify the suggested city, state and country.");
    setErrorMessage("");
  }

  async function lookupPincode(value: string) {
    const pin = value.replace(/\D/g, "").slice(0, 6);
    setPostalCode(pin);
    setMessage("");
    setErrorMessage("");

    const requestId = ++pincodeRequestRef.current;
    if (pin.length !== 6) {
      setPincodeLoading(false);
      return;
    }

    setPincodeLoading(true);

    try {
      // Use our same-origin route so the browser does not depend on a
      // third-party API's CORS configuration or availability.
      const response = await fetch(`/api/location/pincode/${encodeURIComponent(pin)}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const result = (await response.json()) as {
        success?: boolean;
        message?: string;
        data?: {
          city?: string;
          district?: string;
          state?: string;
          country?: string;
          postOffice?: string;
        };
      };

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to look up this PIN code. Please enter the location manually.");
      }

      // Ignore a slower response if the user has already entered another PIN.
      if (requestId !== pincodeRequestRef.current) return;

      const detectedCity = result.data.district || result.data.city || "";
      const detectedState = result.data.state || "";
      const detectedCountry = result.data.country || "India";

      if (detectedCity) setCity(detectedCity);
      if (detectedState) setState(detectedState);
      setCountry(detectedCountry);

      setMessage(
        `PIN code verified: ${result.data.postOffice || detectedCity}${detectedCity ? `, ${detectedCity}` : ""}${detectedState ? `, ${detectedState}` : ""}. Please verify the suggested location.`,
      );
    } catch (error) {
      if (requestId !== pincodeRequestRef.current) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "PIN lookup is temporarily unavailable. Please enter the location manually.",
      );
    } finally {
      if (requestId === pincodeRequestRef.current) setPincodeLoading(false);
    }
  }

  function extractSupabaseError(error: unknown) {
    if (!error || typeof error !== "object") {
      return "Unable to submit the business right now. Please try again.";
    }

    const candidate = error as { message?: string; details?: string };
    const message = candidate.message?.trim();
    const details = candidate.details?.trim();

    if (message) {
      return details && details !== message ? `${message} ${details}` : message;
    }

    if (details) return details;

    return "Unable to submit the business right now. Please try again.";
  }

  function handleRegistrationFocus() {
    if (registrationStartedRef.current) return;
    registrationStartedRef.current = true;
    void trackAnalyticsEvent("business_registration_started");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setErrorMessage("");

    const normalizedBusinessName = businessName.trim().replace(/\s+/g, " ");
    if (!normalizedBusinessName) {
      setErrorMessage("Business name is required.");
      return;
    }
    if (normalizedBusinessName.length > 120) {
      setErrorMessage("Business name must be 120 characters or fewer. Move additional details into About your business.");
      return;
    }
    if (/[\r\n]/.test(businessName) || /[.!?].{2,}/.test(normalizedBusinessName)) {
      setErrorMessage("Enter only the business name here. Move sentences and promotional details into About your business.");
      return;
    }
    if (!businessType.trim()) {
      setErrorMessage("Business type is required.");
      return;
    }
    if (!addressLine1.trim()) {
      setErrorMessage("Business address is required.");
      return;
    }
    if (!city.trim()) {
      setErrorMessage("Business city is required.");
      return;
    }
    if (!state.trim()) {
      setErrorMessage("Business state is required.");
      return;
    }
    if (!country.trim()) {
      setErrorMessage("Business country is required.");
      return;
    }
    if (!postalCode.trim()) {
      setErrorMessage("Business PIN code is required.");
      return;
    }
    if (
      country.trim().toLowerCase() === "india" &&
      !/^\d{6}$/.test(postalCode.trim())
    ) {
      setErrorMessage("Enter a valid 6-digit PIN code.");
      return;
    }
    const normalizedContactEmail = contactEmail.trim();
    if (isBlockedFyiEmail(normalizedContactEmail) || isBlockedFyiEmail(authUser?.email ?? "")) {
      setErrorMessage(BLOCKED_FYI_EMAIL_MESSAGE);
      return;
    }
    if (!normalizedContactEmail) {
      setErrorMessage("Contact email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContactEmail)) {
      setErrorMessage("Enter a valid contact email address.");
      return;
    }

    const normalizedPhone = phone.trim();
    if (!normalizedPhone) {
      setErrorMessage("Business mobile number is required.");
      return;
    }
    const phoneDigits = normalizedPhone.replace(/\D/g, "");
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setErrorMessage("Enter a valid mobile number with 7 to 15 digits.");
      return;
    }
    const normalizedWebsite = website.trim()
      ? /^https?:\/\//i.test(website.trim())
        ? website.trim()
        : `https://${website.trim()}`
      : "";

    if (normalizedWebsite) {
      try {
        new URL(normalizedWebsite);
      } catch {
        setErrorMessage(
          "Enter a valid website URL, for example https://example.com.",
        );
        return;
      }
    }
    setLoading(true);
    setUploadProgress("");

    try {
      const supabase = createSupabaseBrowserClient();

      // A visitor who has not signed in yet is expected to have no auth
      // session. getUser() returns AuthSessionMissingError in that case, which
      // must not prevent the email-signup/OTP path from running.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      let user = sessionData.session?.user ?? null;

      // Validate an existing session with Supabase. Only attempt a refresh when
      // a session exists; never treat an ordinary signed-out visitor as an error.
      if (user) {
        const { data: { user: verifiedUser }, error: userError } = await supabase.auth.getUser();
        if (userError) {
          const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError || !refreshed.user) throw userError;
          user = refreshed.user;
        } else {
          user = verifiedUser;
        }
      }
      if (user) setAuthUser({ id: user.id, email: user.email });

      if (!user) throw new Error("Please sign in with Google or verify your email before submitting your business.");

      // Check contacts before creating/updating a business. Database triggers
      // remain the final protection against concurrent submissions.
      const { data: contactAvailability, error: contactCheckError } = await supabase.rpc(
        "check_business_contact_availability",
        { p_email: normalizedContactEmail.toLowerCase(), p_phone: normalizedPhone },
      );
      if (contactCheckError) throw contactCheckError;
      const availability = contactAvailability as {
        email_available?: boolean;
        phone_available?: boolean;
      } | null;
      const duplicateFields: string[] = [];
      if (availability?.email_available === false) duplicateFields.push("email");
      if (availability?.phone_available === false) duplicateFields.push("phone number");
      if (duplicateFields.length > 0) {
        const fields = duplicateFields.join(" and ");
        setErrorMessage(
          `This business ${fields} is already associated with another Twimzi account. Change the ${fields} below and submit again. Your other business details have been kept.`,
        );
        return;
      }

      // One Twimzi business profile is allowed per authenticated account.
      // Check before updating profile data or attempting business creation;
      // the database RPC independently enforces the same rule against races.
      if (!createdBusinessId) {
        const { data: existingBusiness, error: existingBusinessError } = await supabase
          .from("businesses")
          .select("id,business_name,business_status")
          .eq("owner_profile_id", user.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingBusinessError) throw existingBusinessError;
        if (existingBusiness) {
          const status = String(existingBusiness.business_status ?? "").toLowerCase();
          if (status === "pending") {
            throw new Error("Your business has already been submitted and is pending approval. Please wait for the admin decision. You cannot create another business while this listing is under review.");
          }
          if (status === "approved") {
            throw new Error("Your account already has an approved business listing. You can manage your existing business from the Business Dashboard; a second listing cannot be created with the same account.");
          }
          if (status === "rejected") {
            throw new Error("Your previous business listing was not approved. Please edit and resubmit the existing business from your Business Dashboard instead of creating a new one.");
          }
          throw new Error("Your account already has a business profile. Please continue with that existing profile from your Business Dashboard; one account can register only one business.");
        }
      }

      const profileDisplayName = contactName.trim() || user.email?.trim().toLowerCase();
      if (!profileDisplayName) throw new Error("Your account email is unavailable. Please sign in again.");
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({ full_name: profileDisplayName, username: user.email?.trim().toLowerCase() })
        .eq("id", user.id);
      if (profileUpdateError) throw new Error(`Unable to save your account name: ${profileUpdateError.message}`);

      let businessId = createdBusinessId;

      if (!businessId) {
        const { data, error } = await supabase.rpc("create_business", {
          p_business_name: normalizedBusinessName,
          p_business_type: businessType.trim(),
          p_city: city.trim(),
          p_description: description.trim() || null,
          p_phone: phone.trim() || null,
          p_website: normalizedWebsite || null,
          p_address_line_1: addressLine1.trim(),
          p_address_line_2: addressLine2.trim() || null,
          p_landmark: landmark.trim() || null,
          p_state: state.trim(),
          p_country: country.trim(),
          p_postal_code: postalCode.trim(),
          p_latitude: latitude,
          p_longitude: longitude,
        });

        if (error) throw error;

        const business = Array.isArray(data) ? data[0] : data;
        if (!business?.id) {
          throw new Error("Business was created but no business ID was returned.");
        }

        businessId = business.id as string;
        setCreatedBusinessId(businessId);
        await trackAnalyticsEvent("business_registration_step_completed", {
          step_name: "business_profile_created",
        });
      }

      const { error: categoryError } = await supabase.rpc("set_my_business_primary_category", {
        p_business_id: businessId,
        p_category_id: selectedCategoryId || null,
      });
      if (categoryError) throw new Error(`Unable to save business category: ${categoryError.message}`);

      const { error: tagsError } = await supabase
        .from("businesses")
        .update({ email: normalizedContactEmail.toLowerCase(), keywords: parseTagList(keywords), hashtags: parseTagList(hashtags, true) })
        .eq("id", businessId);

      if (tagsError) throw tagsError;

      const uploads: Array<{
        kind: MediaKind;
        selected: SelectedImage;
      }> = [];

      if (logo) {
        uploads.push({
          kind: "logo",
          selected: logo,
        });
      }

      if (cover) {
        uploads.push({
          kind: "cover",
          selected: cover,
        });
      }

      gallery.forEach((selected) => {
        uploads.push({
          kind: "gallery",
          selected,
        });
      });

      for (let index = 0; index < uploads.length; index += 1) {
        const upload = uploads[index];

        setUploadProgress(
          `Uploading image ${index + 1} of ${uploads.length}...`,
        );

        await uploadImage(
          supabase,
          businessId,
          upload.kind,
          upload.selected,
        );
      }

      setUploadProgress("");
      if (uploads.length > 0) {
        await trackAnalyticsEvent("business_registration_step_completed", {
          step_name: "business_media_uploaded",
        });
      }

      const successText =
        uploads.length > 0
          ? "Your business and selected images have been submitted successfully. The profile will appear publicly after approval."
          : "Your business has been submitted successfully. It will appear publicly after approval.";

      setMessage(successText);
      window.localStorage.removeItem("twimzi-business-registration-draft");
      window.sessionStorage.removeItem("twimzi-business-registration-draft");
      await trackAnalyticsEvent("business_registration_submitted");
      if (leadCaptureConsent) {
        const attribution = getAnalyticsAttribution();
        await supabase.rpc("capture_business_registration_lead", {
          p_session_id: getAnalyticsSessionId(), p_consent: true, p_submitted: true,
          p_source: attribution.utm_source ?? null, p_medium: attribution.utm_medium ?? null,
          p_campaign: attribution.utm_campaign ?? null,
          p_payload: { business_name: businessName, business_type: businessType,
            contact_name: contactName, contact_email: contactEmail, phone, website,
            address_line_1: addressLine1, address_line_2: addressLine2, landmark,
            city, state, country, postal_code: postalCode, description, keywords, hashtags },
        });
      }

      if (logo) {
        revokePreview(logo.preview);
      }

      if (cover) {
        revokePreview(cover.preview);
      }

      gallery.forEach((item) => revokePreview(item.preview));

      setLogo(null);
      setCover(null);
      setGallery([]);
      setCreatedBusinessId(null);
      setBusinessName("");
      setBusinessType("");
      setContactName("");
      setContactEmail("");
      setLeadCaptureConsent(false);
      setAddressLine1("");
      setAddressLine2("");
      setLandmark("");
      setCity("");
      setState("");
      setCountry("India");
      setPostalCode("");
      setLatitude(null);
      setLongitude(null);
      setDescription("");
      setPhone("");
      setWebsite("");

      window.setTimeout(() => {
  window.location.replace("/businesses/dashboard");
}, 900);
    } catch (error) {
      setUploadProgress("");

      const message = extractSupabaseError(error);
      const candidate = error && typeof error === "object" ? error as { code?: string; status?: number; statusCode?: number } : {};
      setErrorMessage(message);
      void trackRegistrationDiagnostic({
        eventName: "business_registration_failed",
        stage: createdBusinessId ? "media_or_profile_completion" : "business_creation_or_auth",
        httpStatus: candidate.status ?? candidate.statusCode ?? 400,
        errorCode: candidate.code,
        errorMessage: message,
        metadata: { hasBusinessDraft: Boolean(businessName), hasCreatedBusiness: Boolean(createdBusinessId) },
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <PageHero
        eyebrow="For businesses"
        title="Create your Twimzi business presence."
        description="Start building a profile for your business, products, services, offers and updates."
      />

      <Container>
        <div className="grid gap-4 pt-10 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h2 className="font-bold text-[var(--color-text)]">Get discovered</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
              Create a public profile customers can find when exploring local businesses.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h2 className="font-bold text-[var(--color-text)]">Show what you offer</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
              Present your products, services, offers, photos and business updates.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h2 className="font-bold text-[var(--color-text)]">Connect with customers</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
              Give people a place to learn about your business and contact you.
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl py-8">
          <div className="mb-5 rounded-2xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-4 text-sm leading-6 text-[var(--color-text-secondary)]">
            <strong className="text-[var(--color-text)]">Simple 4-step registration.</strong>{" "}
            Verify your account first, then add business details, address and optional photos. GPS and photo uploads are optional.
          </div>
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            onFocusCapture={handleRegistrationFocus}
            className="rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-md)] sm:p-8"
          >
            {currentStep === 1 ? (
              <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)]"><section className="space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-6 sm:p-8">
                <div className="text-center"><h2 className="text-2xl font-bold">Welcome to Twimzi</h2><p className="mt-2 text-sm text-[var(--color-text-muted)]">Create or verify your account to start registering your business.</p></div>
                <Button type="button" variant="outline" className="w-full" disabled={otpLoading} onClick={continueWithGoogle}>Continue with Google</Button>
                {authUser && <Button type="button" className="w-full" disabled={otpLoading} onClick={acceptTermsForSignedInUser}>{otpLoading ? "Saving acceptance..." : "Accept & continue with existing account"}</Button>}
                <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]"><span className="h-px flex-1 bg-[var(--color-border)]" />OR CONTINUE WITH EMAIL<span className="h-px flex-1 bg-[var(--color-border)]" /></div>
                <div><label htmlFor="registration-email" className="mb-2 block text-sm font-semibold">Email address</label><input id="registration-email" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" className="min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-sm outline-none focus:border-[var(--color-primary)]" /></div>
                {!signupOtpSent ? <Button type="button" className="w-full" disabled={otpLoading || !authEmail.trim()} onClick={sendEmailOtp}>{otpLoading ? "Sending code..." : "Send verification code"}</Button> : <>
                  <p className="text-sm text-[var(--color-text-muted)]">Enter the 6-digit code sent to <strong>{authEmail}</strong>.</p>
                  <input aria-label="Email verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={signupOtp} onChange={(event) => setSignupOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" className="min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-center text-lg tracking-[0.4em]" />
                  <div className="flex items-center justify-between gap-3 text-sm"><button type="button" disabled={otpLoading} onClick={sendEmailOtp} className="font-semibold text-[var(--color-primary)] underline">Resend code</button><button type="button" onClick={() => { setSignupOtpSent(false); setSignupOtp(""); }} className="font-semibold text-[var(--color-primary)] underline">Change email</button></div>
                  <Button type="button" className="w-full" disabled={otpLoading || signupOtp.length !== 6} onClick={verifyEmailOtp}>{otpLoading ? "Verifying..." : "Verify email and continue"}</Button>
                </>}
                {errorMessage && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{errorMessage}</div>}
                {message && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">{message}</div>}
                <p className="text-center text-xs leading-5 text-[var(--color-text-muted)]">No password is required for email OTP sign-in.</p>
                <label className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-white p-4 text-sm leading-6">
                  <input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
                  <span>I have read and agree to Twimzi&apos;s <Link href="/terms-and-conditions" target="_blank" className="font-semibold text-[var(--color-primary)] underline">Terms &amp; Conditions</Link> and acknowledge the <Link href="/privacy-policy" target="_blank" className="font-semibold text-[var(--color-primary)] underline">Privacy Policy</Link>. Acceptance is required to create or use an account for business registration.</span>
                </label>
              </section>
              <aside className="relative isolate flex min-h-[560px] flex-col justify-between overflow-hidden rounded-3xl bg-[#11152F] p-7 text-white shadow-[0_24px_70px_rgba(35,29,91,0.22)] sm:p-9">
                <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[#7548E8]/50 blur-3xl" />
                <div aria-hidden="true" className="absolute -bottom-28 -left-20 -z-10 h-72 w-72 rounded-full bg-[#12C9D5]/30 blur-3xl" />
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-cyan-100"><span className="h-2 w-2 rounded-full bg-[#36D5CE]" /> YOUR BUSINESS, DISCOVERED</span>
                  <h2 className="mt-6 max-w-md text-3xl font-bold leading-tight sm:text-4xl">Give your business a place to <span className="bg-gradient-to-r from-[#B79BFF] to-[#48E0DD] bg-clip-text text-transparent">get noticed.</span></h2>
                  <p className="mt-4 max-w-md text-sm leading-7 text-slate-300">Create your free Twimzi business profile and bring your story, products and services together in one place.</p>
                </div>
                <div className="relative my-9 rounded-2xl border border-white/15 bg-white/[0.08] p-5 backdrop-blur-sm">
                  <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Your business profile</span><span className="rounded-full bg-emerald-300/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">YOUR SPACE TO GROW</span></div>
                  <div className="mt-5 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-[#A78BFA] to-[#22D3D1] text-xl font-bold text-[#15152F]">B</div><div><div className="h-3 w-32 rounded-full bg-white/80" /><div className="mt-2 h-2 w-20 rounded-full bg-white/30" /></div></div>
                  <div className="mt-5 grid grid-cols-3 gap-2"><div className="rounded-xl bg-white/10 p-3"><span className="text-lg">🏪</span><p className="mt-2 text-[11px] font-medium text-slate-200">Business</p></div><div className="rounded-xl bg-white/10 p-3"><span className="text-lg">📦</span><p className="mt-2 text-[11px] font-medium text-slate-200">Products</p></div><div className="rounded-xl bg-white/10 p-3"><span className="text-lg">📍</span><p className="mt-2 text-[11px] font-medium text-slate-200">Location</p></div></div>
                  <div className="mt-4 flex items-center gap-2 text-xs text-cyan-100"><span className="h-1.5 w-1.5 rounded-full bg-[#36D5CE]" /> Built around what makes your business unique</div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-white">Your journey starts with four simple steps</h3>
                  <div className="grid grid-cols-2 gap-3 text-xs text-slate-200"><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 font-bold text-cyan-200">1</span> Verify account</div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 font-bold text-cyan-200">2</span> Add details</div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 font-bold text-cyan-200">3</span> Add address</div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 font-bold text-cyan-200">4</span> Review & submit</div></div>
                  <p className="border-t border-white/15 pt-4 text-xs leading-5 text-slate-400">Free to submit · No password needed for email verification · Photos are optional</p>
                </div>
              </aside>
              </div>
            ) : (
            <>
            <div className="mb-6">
              <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[var(--color-text-muted)]"><span>Step {currentStep} of 4</span><span>{currentStep === 2 ? "Business details" : currentStep === 3 ? "Business address" : "Photos & review"}</span></div>
              <div className="grid grid-cols-2 gap-2">{[2,3].map((step) => <div key={step} className={`h-1.5 rounded-full ${step <= currentStep ? "bg-[var(--color-primary)]" : "bg-[var(--color-border)]"}`} />)}</div>
              <div className="mt-4 flex items-center justify-between gap-3"><div><h2 className="text-2xl font-bold">{currentStep === 2 ? "Business details" : currentStep === 3 ? "Business address" : "Photos & review"}</h2><p className="mt-1 text-sm text-[var(--color-text-muted)]">{currentStep === 2 ? "Tell customers about your business." : currentStep === 3 ? "Where can customers find your business?" : "Add optional photos and review your information before submitting."}</p></div><span className="rounded-full bg-[var(--color-primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">Step {currentStep}/4</span></div>
            </div>
            <div className="grid gap-5">
              {currentStep === 2 && (<>
              <div>
                <label
                  htmlFor="business-name"
                  className="mb-2 block text-sm font-semibold"
                >
                  Business name *
                </label>

                <input
                  id="business-name"
                  value={businessName}
                  onChange={(event) => setBusinessName(event.target.value.slice(0, 120))}
                  placeholder="e.g. ABC Manufacturing"
                  maxLength={120}
                  required
                  aria-describedby="business-name-help business-name-count"
                  className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  <p id="business-name-help" className="text-xs leading-5 text-[var(--color-text-muted)]">
                    Enter only your business or professional name. Add products, services and promotional details in the description below.
                  </p>
                  <span id="business-name-count" className="shrink-0 text-xs text-[var(--color-text-muted)]" aria-live="polite">
                    {businessName.length}/120
                  </span>
                </div>
              <div>
                <label htmlFor="description" className="mb-2 block text-sm font-semibold">
                  About your business <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value.slice(0, 2000))}
                  rows={4}
                  maxLength={2000}
                  aria-describedby="business-description-help business-description-count"
                  placeholder="Describe what your business does, the products or services you offer, your specialities and the customers you serve."
                  className="w-full rounded-xl border border-[var(--color-border)] px-4 py-3 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  <p id="business-description-help" className="text-xs leading-5 text-[var(--color-text-muted)]">
                    Keep the name short and put all additional information here.
                  </p>
                  <span id="business-description-count" className="shrink-0 text-xs text-[var(--color-text-muted)]" aria-live="polite">
                    {description.length}/2,000
                  </span>
                </div>
              </div>
              </div>

              <div>
                <label
                  htmlFor="business-type"
                  className="mb-2 block text-sm font-semibold"
                >
                  Business type *
                </label>

                <select
                  id="business-type"
                  value={businessType}
                  onChange={(event) =>
                    setBusinessType(event.target.value)
                  }
                  required
                  className="min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                >
                  <option value="">Select business type</option>
                  <option value="Manufacturer">Manufacturer</option>
                  <option value="Trader">Trader / Wholesaler</option>
                  <option value="Professional">Professional</option>
                  <option value="Home Service">
                    Home Service Provider
                  </option>
                  <option value="Shop">Local Shop</option>
                  <option value="Restaurant">Restaurant</option>
                  <option value="Dealer">Dealer</option>
                  <option value="Service Provider">
                    Service Provider
                  </option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="business-category" className="mb-2 block text-sm font-semibold">
                  Business category <span className="font-normal text-[var(--color-text-muted)]">(Optional)</span>
                </label>
                <select
                  id="business-category"
                  value={selectedCategoryId}
                  onChange={(event) => setSelectedCategoryId(event.target.value)}
                  className="min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                >
                  <option value="">Choose a category (optional)</option>
                  {availableCategories.map((category) => (
                    <option key={category.id} value={category.id}>{category.category_name}</option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">
                  Select the closest match so customers can find your business in the right directory.
                </p>
              </div>
              </>)}

              {currentStep === 3 && (<>
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-bold">Business location</h3>
                    <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
                      Add your business address. Sharing your exact GPS location is optional.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={useCurrentLocation}
                    disabled={locationLoading}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-dark)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {locationLoading ? "Detecting..." : "Use Current Location"}
                  </button>
                </div>

                <div className="mt-5 grid gap-5">
                  <div>
                    <label htmlFor="address-line-1" className="mb-2 block text-sm font-semibold">
                      Business address *
                    </label>
                    <div className="relative">
                      <input id="address-line-1" value={addressLine1} onChange={(event) => setAddressLine1(event.target.value)} placeholder="Start typing street, area, city or postal code" autoComplete="street-address" required className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10" />
                      {addressSuggestions.length > 0 && <div role="listbox" aria-label="Address suggestions" className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-[var(--color-border)] bg-white shadow-xl">
                        {addressSuggestions.map((suggestion, index) => <button key={`${suggestion.label}-${index}`} type="button" role="option" aria-selected="false" onClick={() => selectAddressSuggestion(suggestion)} className="block w-full border-b border-[var(--color-border)] px-4 py-3 text-left text-sm last:border-b-0 hover:bg-[var(--color-secondary)]">
                          <span className="block font-semibold">{suggestion.label}</span><span className="mt-1 block text-xs text-[var(--color-text-muted)]">{[suggestion.city, suggestion.state, suggestion.country, suggestion.postcode].filter(Boolean).join(", ")}</span>
                        </button>)}
                      </div>}
                      {addressSearchLoading && <span className="absolute right-3 top-3 text-xs text-[var(--color-text-muted)]">Searching…</span>}
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="address-line-2" className="mb-2 block text-sm font-semibold">
                        Address line 2
                      </label>
                      <input
                        id="address-line-2"
                        value={addressLine2}
                        onChange={(event) => setAddressLine2(event.target.value)}
                        placeholder="Building, floor, unit, etc."
                        className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="landmark" className="mb-2 block text-sm font-semibold">
                        Landmark
                      </label>
                      <input
                        id="landmark"
                        value={landmark}
                        onChange={(event) => setLandmark(event.target.value)}
                        placeholder="Near landmark"
                        className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                      />
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="city" className="mb-2 block text-sm font-semibold">
                        City *
                      </label>
                      <input
                        id="city"
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        placeholder="Ludhiana"
                        required
                        className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="state" className="mb-2 block text-sm font-semibold">
                        State *
                      </label>
                      <input
                        id="state"
                        value={state}
                        onChange={(event) => setState(event.target.value)}
                        placeholder="Punjab"
                        required
                        className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                      />
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="country" className="mb-2 block text-sm font-semibold">
                        Country *
                      </label>
                      <input
                        id="country"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                        placeholder="India"
                        required
                        className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="postal-code" className="mb-2 block text-sm font-semibold">
                        PIN code *
                      </label>
                      <div className="relative">
                        <input
                          id="postal-code"
                          inputMode="numeric"
                          value={postalCode}
                          onChange={(event) => lookupPincode(event.target.value)}
                          placeholder="141001"
                          maxLength={6}
                          required
                          className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 pr-28 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                        />
                        <span className="absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-[var(--color-text-muted)]">
                          {pincodeLoading ? "Checking..." : "6 digits"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {latitude !== null && longitude !== null ? (
                    <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                      <p className="font-semibold">GPS location captured</p>
                      <div className="mt-2 grid gap-1 sm:grid-cols-2">
                        <span>Latitude: {latitude.toFixed(6)}</span>
                        <span>Longitude: {longitude.toFixed(6)}</span>
                      </div>
                      <p className="mt-2 text-xs text-green-700">
                        Please verify the address above before submitting.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                      GPS location has not been shared. You can continue without it.
                    </div>
                  )}
                </div>
              </section>
              </>)}

              {currentStep === 2 && (<>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="mb-2 block text-sm font-semibold">Your name <span className="font-normal text-[var(--color-text-muted)]">(optional)</span></label>
                  <input id="contact-name" value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Enter your name (leave blank to use your email)" autoComplete="name" className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)]" />
                </div>
                <div>
                  <label htmlFor="contact-email" className="mb-2 block text-sm font-semibold">Contact email *</label>
                  <input id="contact-email" type="email" value={contactEmail} onChange={(event) => { setContactEmail(event.target.value); setErrorMessage(""); }} placeholder="you@example.com" autoComplete="email" required aria-required="true" className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)]" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-2 block text-sm font-semibold"
                >
                  Business phone *
                </label>

                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setErrorMessage("");
                  }}
                  placeholder="+91 XXXXX XXXXX"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  aria-required="true"
                  className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                />
              </div>

              </>)}

              {currentStep === 4 && (<>
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-5">
                <h3 className="font-bold">Review your business details</h3>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-[var(--color-text-muted)]">Business name</dt><dd className="font-semibold">{businessName || "Not entered"}</dd></div>
                  <div><dt className="text-[var(--color-text-muted)]">Business type</dt><dd className="font-semibold">{businessType || "Not selected"}</dd></div>
                  <div><dt className="text-[var(--color-text-muted)]">Business category</dt><dd className="font-semibold">{availableCategories.find((category) => category.id === selectedCategoryId)?.category_name || "Not selected (optional)"}</dd></div>
                  <div><dt className="text-[var(--color-text-muted)]">Contact number</dt><dd className="font-semibold">{phone || "Not entered"}</dd></div>
                  <div><dt className="text-[var(--color-text-muted)]">Contact email</dt><dd className="font-semibold">{contactEmail || authUser?.email || "Not entered"}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-[var(--color-text-muted)]">Business address</dt><dd className="font-semibold">{[addressLine1, addressLine2, landmark, city, state, postalCode, country].filter(Boolean).join(", ") || "Not entered"}</dd></div>
                </dl>
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">You can go Back to edit any details. Photos and GPS location are optional.</p>
              </section>
              <details open className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-5">
                <summary className="cursor-pointer text-sm font-bold text-[var(--color-text)]">
                  Optional profile enhancements — add now or later
                </summary>
                <div className="mt-5 grid gap-5">
              <div>
                <label
                  htmlFor="website"
                  className="mb-2 block text-sm font-semibold"
                >
                  Website
                </label>

                <input
                  id="website"
                  type="text"
                  inputMode="url"
                  value={website}
                  onChange={(event) =>
                    setWebsite(event.target.value)
                  }
                  placeholder="https://example.com"
                  className="min-h-12 w-full rounded-xl border border-[var(--color-border)] px-4 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
                />
              </div>



              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                    <ImagePlus className="h-5 w-5" />
                  </div>

                <div>
                  <label htmlFor="business_keywords" className="mb-2 block text-sm font-semibold">Keywords</label>
                  <input id="business_keywords" value={keywords} onChange={(event) => setKeywords(event.target.value)} placeholder="e.g. local shop, wholesale, repair" className="h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-sm" />
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">Comma-separated; up to 20 keywords.</p>
                </div>
                <div>
                  <label htmlFor="business_hashtags" className="mb-2 block text-sm font-semibold">Hashtags</label>
                  <input id="business_hashtags" value={hashtags} onChange={(event) => setHashtags(event.target.value)} placeholder="e.g. #Ludhiana, #Wholesale" className="h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-sm" />
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">Comma-separated; # is optional.</p>
                </div>

                  <div>
                    <h3 className="font-bold">
                      Business media
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
                      Add a logo, cover image and up to{" "}
                      {MAX_GALLERY_IMAGES} gallery images.
                      Logo and cover images can be up to 5 MB;
                      gallery images can be up to 10 MB.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor="business-logo"
                        className="text-sm font-semibold"
                      >
                        Logo
                      </label>

                      {logo ? (
                        <button
                          type="button"
                          onClick={() =>
                            clearSingleImage("logo")
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          <X className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      ) : null}
                    </div>

                    <label
                      htmlFor="business-logo"
                      className="group relative flex min-h-44 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-white transition hover:border-[var(--color-primary)]"
                    >
                      {logo ? (
                        <img
                          src={logo.preview}
                          alt="Selected business logo"
                          className="absolute inset-0 h-full w-full object-contain p-4"
                        />
                      ) : (
                        <div className="text-center">
                          <UploadCloud className="mx-auto h-8 w-8 text-[var(--color-primary)]" />

                          <p className="mt-2 text-sm font-semibold">
                            Upload logo
                          </p>

                          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                            PNG, JPG, WEBP · 5 MB max
                          </p>
                        </div>
                      )}

                      <input
                        id="business-logo"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) =>
                          selectSingleImage(
                            event.target.files?.[0],
                            "logo",
                          )
                        }
                      />
                    </label>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor="business-cover"
                        className="text-sm font-semibold"
                      >
                        Cover image
                      </label>

                      {cover ? (
                        <button
                          type="button"
                          onClick={() =>
                            clearSingleImage("cover")
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          <X className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      ) : null}
                    </div>

                    <label
                      htmlFor="business-cover"
                      className="group relative flex min-h-44 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-white transition hover:border-[var(--color-primary)]"
                    >
                      {cover ? (
                        <img
                          src={cover.preview}
                          alt="Selected business cover"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <div className="text-center">
                          <UploadCloud className="mx-auto h-8 w-8 text-[var(--color-primary)]" />

                          <p className="mt-2 text-sm font-semibold">
                            Upload cover
                          </p>

                          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                            PNG, JPG, WEBP · 5 MB max
                          </p>
                        </div>
                      )}

                      <input
                        id="business-cover"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) =>
                          selectSingleImage(
                            event.target.files?.[0],
                            "cover",
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label
                      htmlFor="business-gallery"
                      className="text-sm font-semibold"
                    >
                      Gallery images
                    </label>

                    <span className="text-xs text-[var(--color-text-muted)]">
                      {gallery.length}/{MAX_GALLERY_IMAGES}
                    </span>
                  </div>

                  <label
                    htmlFor="business-gallery"
                    className="flex min-h-28 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-white transition hover:border-[var(--color-primary)]"
                  >
                    <div className="text-center">
                      <UploadCloud className="mx-auto h-7 w-7 text-[var(--color-primary)]" />

                      <p className="mt-2 text-sm font-semibold">
                        Add gallery images
                      </p>

                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Select multiple images · 10 MB max each
                      </p>
                    </div>

                    <input
                      id="business-gallery"
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(event) => {
                        selectGalleryImages(event.target.files);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>

                  {gallery.length > 0 ? (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {gallery.map((item, index) => (
                        <div
                          key={item.preview}
                          className="group relative aspect-square overflow-hidden rounded-xl border border-[var(--color-border)] bg-white"
                        >
                          <img
                            src={item.preview}
                            alt={`Gallery image ${index + 1}`}
                            className="h-full w-full object-cover"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              removeGalleryImage(index)
                            }
                            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-600"
                            aria-label={`Remove gallery image ${index + 1}`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <p className="mt-4 text-xs text-[var(--color-text-muted)]">
                  {totalSelectedImages === 0
                    ? "Images are optional."
                    : `${totalSelectedImages} image${
                        totalSelectedImages === 1 ? "" : "s"
                      } selected.`}
                </p>
              </section>
                </div>
              </details>
              </>)}

              {errorMessage && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                  {errorMessage}
                </div>
              )}

              {message && (
                <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              {uploadProgress ? (
                <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary-light)] p-4 text-sm font-semibold text-[var(--color-primary)]">
                  {uploadProgress}
                </div>
              ) : null}

              <label className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-4 text-sm leading-6">
                <input type="checkbox" checked={leadCaptureConsent} onChange={(event) => { const accepted = event.target.checked; setLeadCaptureConsent(accepted); if (!accepted) { const supabase = createSupabaseBrowserClient(); void supabase.rpc("capture_business_registration_lead", { p_session_id: getAnalyticsSessionId(), p_payload: {}, p_consent: false, p_submitted: false }); } }} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
                <span>I agree that Twimzi may securely save the business and contact details I enter here if I do not complete registration, so the Twimzi team can contact me to help finish setup. I can continue registration without opting in.</span>
              </label>

              {currentStep > 1 && currentStep < 4 ? (
                <div className="flex items-center justify-between gap-3 pt-3">
                  <Button type="button" variant="outline" onClick={() => { setErrorMessage(""); setMessage(""); setCurrentStep(currentStep - 1); }}>Back</Button>
                  <Button type="button" onClick={() => {
                    setErrorMessage(""); setMessage("");
                    if (currentStep === 2) {
                      if (!businessName.trim() || !businessType.trim() || !phone.trim() || !contactEmail.trim()) { setErrorMessage("Please complete the required business details before continuing."); return; }
                      if (isBlockedFyiEmail(contactEmail) || isBlockedFyiEmail(authUser?.email ?? "")) { setErrorMessage(BLOCKED_FYI_EMAIL_MESSAGE); return; }
                      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) { setErrorMessage("Enter a valid contact email address."); return; }
                      const digits = phone.replace(/\D/g, "");
                      if (digits.length < 7 || digits.length > 15) { setErrorMessage("Enter a valid business phone number."); return; }
                    }
                    if (currentStep === 3) {
                      if (!addressLine1.trim() || !city.trim() || !state.trim() || !country.trim() || !postalCode.trim()) { setErrorMessage("Please complete the required business address fields."); return; }
                      if (country.trim().toLowerCase() === "india" && !/^\d{6}$/.test(postalCode.trim())) { setErrorMessage("Enter a valid 6-digit PIN code."); return; }
                    }
                    setCurrentStep(currentStep + 1);
                  }}>Next</Button>
                </div>
              ) : currentStep === 4 ? (
                <div className="flex items-center justify-between gap-3 pt-3">
                  <Button type="button" variant="outline" onClick={() => { setErrorMessage(""); setMessage(""); setCurrentStep(3); }}>Back</Button>
                  <Button type="submit" disabled={loading}>{loading ? uploadProgress || "Submitting..." : "Submit business for review"}</Button>
                </div>
              ) : null}
            </div>
            </>
            )}
          </form>
        </div>
      </Container>
      <Container>
        <section aria-labelledby="business-registration-faq" className="pb-16 pt-4">
          <div className="mx-auto max-w-4xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">Business registration help</p>
            <h2 id="business-registration-faq" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Frequently asked questions about listing your business</h2>
            <p className="mt-3 text-sm leading-7 text-[var(--color-text-secondary)]">Clear answers about creating a free business profile on Twimzi.</p>
            <div className="mt-7 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-white px-5 sm:px-7">
              {registrationFaqs.map((item) => (
                <article key={item.question} className="py-5">
                  <h3 className="font-bold text-[var(--color-text)]">{item.question}</h3>
                  <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
                </article>
              ))}
            </div>
            <p className="mt-5 text-sm leading-7 text-[var(--color-text-secondary)]">Start with the <Link href="/businesses/location/ludhiana-punjab" className="font-semibold text-[var(--color-primary)] underline">Ludhiana business directory</Link> or <Link href="/about" className="font-semibold text-[var(--color-primary)] underline">learn about Twimzi</Link>.</p>
          </div>
        </section>
      </Container>
      <StructuredData data={registrationFaqSchema} />
    </main>
  );
}