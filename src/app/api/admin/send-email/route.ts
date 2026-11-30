import tls from "node:tls";
import { createHmac } from "node:crypto";
import { createInterface } from "node:readline";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { EMAIL_TEMPLATE_LIBRARY } from "@/lib/email/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SmtpConnection = {
  write: (value: string) => void;
  nextResponse: () => Promise<string>;
  close: () => void;
};

function createSmtpConnection(socket: tls.TLSSocket): SmtpConnection {
  const reader = createInterface({ input: socket });
  const lines: string[] = [];
  const waiters: Array<(line: string) => void> = [];
  reader.on("line", (line) => {
    const waiter = waiters.shift();
    if (waiter) waiter(line);
    else lines.push(line);
  });
  return {
    write: (value) => socket.write(value),
    nextResponse: async () => {
      const first = lines.length ? lines.shift()! : await new Promise<string>((resolve) => waiters.push(resolve));
      const code = first.slice(0, 3);
      let response = first;
      if (first[3] === "-") {
        while (true) {
          const line = lines.length ? lines.shift()! : await new Promise<string>((resolve) => waiters.push(resolve));
          response += "\n" + line;
          if (line.startsWith(code + " ")) break;
        }
      }
      return response;
    },
    close: () => { reader.close(); socket.end(); },
  };
}

async function expect(connection: SmtpConnection, expected: string[]) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      connection.nextResponse(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          connection.close();
          reject(new Error("Hostinger SMTP response timed out."));
        }, 8000);
      }),
    ]);
    const code = response.slice(0, 3);
    if (!expected.includes(code)) throw new Error("SMTP server rejected a command (" + code + "): " + response.replace(/\s+/g, " ").slice(4, 304));
    return response;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function encodeHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeSubject(value: string) {
  const clean = encodeHeader(value);
  return /^[\x20-\x7E]*$/.test(clean) ? clean : "=?UTF-8?B?" + Buffer.from(clean, "utf8").toString("base64") + "?=";
}



function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character] || character);
}

function buildBrandedHtml(subject: string, body: string, ctaLabel?: string, ctaUrl?: string) {
  const paragraphs = body.split(/\\n\\n+/).map((part) => {
    const lines = part.split("\\n");
    const isList = lines.every((line) => line.trim().startsWith("•"));
    if (isList) {
      return '<ul style="margin:0 0 20px;padding-left:22px;color:#475569;font-size:15px;line-height:1.85">' +
        lines.map((line) => '<li style="padding:2px 0">' + escapeEmailHtml(line.replace(/^\\s*•\\s*/, "")) + "</li>").join("") + "</ul>";
    }
    return '<p style="margin:0 0 18px;color:#475569;font-size:15px;line-height:1.85">' +
      lines.map(escapeEmailHtml).join("<br>") + "</p>";
  }).join("");
  const cta = ctaLabel && ctaUrl
    ? '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 26px"><tr><td align="center" bgcolor="#0d9488" style="border-radius:10px"><a href="' + escapeEmailHtml(ctaUrl) + '" style="display:inline-block;padding:15px 25px;color:#ffffff;font-size:14px;font-weight:700;letter-spacing:.2px;text-decoration:none;border-radius:10px">' + escapeEmailHtml(ctaLabel) + '</a></td></tr></table>'
    : "";
  const logo = "https://www.twimzi.com/twimzi-logo.png";
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>' + escapeEmailHtml(subject) + '</title></head>' +
    '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;-webkit-text-size-adjust:100%">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' + escapeEmailHtml(subject) + ' — Discover. Connect. Grow.</div>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f1f5f9;padding:28px 12px"><tr><td align="center">' +
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">' +
    '<tr><td align="center" style="padding:22px 28px;background:#ffffff;border-bottom:1px solid #e2e8f0"><a href="https://www.twimzi.com" style="text-decoration:none"><img src="' + logo + '" width="156" alt="Twimzi" style="display:block;width:156px;max-width:60%;height:auto;border:0;outline:none;text-decoration:none"></a></td></tr>' +
    '<tr><td style="padding:0;background:#0d9488"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding:27px 32px 29px"><p style="margin:0 0 9px;color:#ccfbf1;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase">DISCOVER · CONNECT · GROW</p><h1 style="margin:0;color:#ffffff;font-size:25px;line-height:1.3;font-weight:700">' + escapeEmailHtml(subject) + '</h1></td></tr></table></td></tr>' +
    '<tr><td style="padding:32px 32px 30px">' + paragraphs + cta +
    '<p style="margin:24px 0 0;color:#64748b;font-size:13px;line-height:1.7">We’re here to help. Visit <a href="https://www.twimzi.com" style="color:#0d9488;font-weight:700;text-decoration:none">Twimzi.com</a> to explore more.</p></td></tr>' +
    '<tr><td style="padding:22px 32px;background:#f8fafc;border-top:1px solid #e2e8f0"><p style="margin:0 0 8px;color:#334155;font-size:12px;font-weight:700">Twimzi — Digital Operating System for Every Local Business</p><p style="margin:0;color:#64748b;font-size:11px;line-height:1.7">You are receiving this email because of activity related to your Twimzi account or business listing, or because you opted in to receive updates. Please use the unsubscribe link in marketing emails to change your preferences.</p><p style="margin:12px 0 0;color:#94a3b8;font-size:11px">© ' + new Date().getFullYear() + ' Twimzi · <a href="https://www.twimzi.com" style="color:#0d9488;text-decoration:none">www.twimzi.com</a></p></td></tr>' +
    '</table></td></tr></table></body></html>';
}

async function sendViaHostinger(to: string, subject: string, body: string, html: string) {
  const host = process.env.HOSTINGER_SMTP_HOST;
  const port = Number(process.env.HOSTINGER_SMTP_PORT || "465");
  const user = process.env.HOSTINGER_SMTP_USER;
  const pass = process.env.HOSTINGER_SMTP_PASS;
  const from = process.env.HOSTINGER_SMTP_FROM || user;

  if (!host || !user || !pass || !from || !Number.isInteger(port) || port !== 465) {
    throw new Error("Hostinger SMTP is not configured. Set HOSTINGER_SMTP_HOST, HOSTINGER_SMTP_PORT=465, HOSTINGER_SMTP_USER, HOSTINGER_SMTP_PASS and HOSTINGER_SMTP_FROM in the hosting environment.");
  }

  const socket = tls.connect({ host, port, servername: host, timeout: 15000 });
  await new Promise<void>((resolve, reject) => {
    socket.once("secureConnect", resolve);
    socket.once("error", reject);
    socket.once("timeout", () => reject(new Error("SMTP connection timed out.")));
  });

  const connection = createSmtpConnection(socket);
  try {
    await expect(connection, ["220"]);
    connection.write("EHLO twimzi.com\r\n");
    await expect(connection, ["250"]);
    connection.write("AUTH LOGIN\r\n");
    await expect(connection, ["334"]);
    connection.write(Buffer.from(user).toString("base64") + "\r\n");
    await expect(connection, ["334"]);
    connection.write(Buffer.from(pass).toString("base64") + "\r\n");
    await expect(connection, ["235"]);
    connection.write("MAIL FROM:<" + encodeHeader(from) + ">\r\n");
    await expect(connection, ["250"]);
    connection.write("RCPT TO:<" + encodeHeader(to) + ">\r\n");
    await expect(connection, ["250", "251"]);
    connection.write("DATA\r\n");
    await expect(connection, ["354"]);
    const boundary = "twimzi-alt-" + Date.now().toString(16) + "-" + Buffer.from(to).toString("hex").slice(0, 12);
    const encodePart = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();
    const message = [
      "From: " + encodeHeader(from),
      "To: " + encodeHeader(to),
      "Subject: " + encodeSubject(subject),
      "MIME-Version: 1.0",
      "Content-Type: multipart/alternative; boundary=\""+boundary+"\"",
      "",
      "--" + boundary,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encodePart(body),
      "--" + boundary,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encodePart(html),
      "--" + boundary + "--",
      ".",
      "",
    ].join("\r\n");
    connection.write(message + "\r\n");
    await expect(connection, ["250"]);
    // A 250 response after DATA means the SMTP server accepted the message.
    // Do not mark it failed if the server closes during the optional QUIT exchange.
    connection.write("QUIT\r\n");
  } finally {
    connection.close();
  }
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: isSuperAdmin, error: roleError } = await supabase.rpc("is_super_admin");
    if (roleError || isSuperAdmin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });

    const { data, error } = await supabase
      .from("email_campaign_recipients")
      .select("email")
      .in("status", ["accepted", "queued"])
      .order("created_at", { ascending: false })
      .limit(10000);
    if (error) {
      console.error("[admin/send-email] duplicate history lookup failed", error.message);
      return NextResponse.json({ error: "Previously emailed contacts could not be checked." }, { status: 500 });
    }
    const previouslyContacted = Array.from(new Set((data ?? [])
      .map((row) => String(row.email || "").trim().toLowerCase())
      .filter(Boolean)));
    return NextResponse.json({ previouslyContacted });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not check email history." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const internalSecret = process.env.EMAIL_AUTOMATION_CRON_SECRET;
    const isInternal = !!internalSecret && request.headers.get("authorization") === `Bearer ${internalSecret}`;
    if (isInternal && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not configured for the automation worker." }, { status: 503 });
    }
    const supabase = isInternal
      ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      : await createSupabaseServerClient();
    const { data: { user } } = isInternal ? { data: { user: null } } : await supabase.auth.getUser();
    if (!isInternal) {
      if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
      const { data: isSuperAdmin, error: roleError } = await supabase.rpc("is_super_admin");
      if (roleError || isSuperAdmin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
    }

    const payload = await request.json();
    const rawRecipients: unknown = payload.recipients ?? (typeof payload.to === "string" ? [payload.to] : []);
    if (!Array.isArray(rawRecipients) || rawRecipients.length < 1 || rawRecipients.length > 1 || !rawRecipients.every((item) => typeof item === "string")) {
      return NextResponse.json({ error: "Provide exactly one recipient email address per request to stay within hosting request time limits." }, { status: 400 });
    }
    const recipients = Array.from(new Set((rawRecipients as string[]).map((email) => email.trim().toLowerCase())));
    if (recipients.some((email) => email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json({ error: "One or more recipient email addresses are invalid." }, { status: 400 });
    }
    const subject = typeof payload.subject === "string" ? payload.subject.trim() : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    const suppliedHtml = typeof payload.html === "string" ? payload.html.trim() : "";
    const campaignName = typeof payload.campaignName === "string" ? payload.campaignName.trim().slice(0, 120) : "Email campaign";
    if (!subject || subject.length > 200 || /[\r\n]/.test(subject)) {
      return NextResponse.json({ error: "Enter a subject of up to 200 characters." }, { status: 400 });
    }
    if (!body || body.length > 20000 || suppliedHtml.length > 60000) {
      return NextResponse.json({ error: "Enter a message up to 20,000 characters and HTML up to 60,000 characters." }, { status: 400 });
    }
    const templateId = typeof payload.templateId === "string" ? payload.templateId : "";
    const selectedTemplate = EMAIL_TEMPLATE_LIBRARY.find((item) => item.id === templateId)
      ?? EMAIL_TEMPLATE_LIBRARY.find((item) => item.label === campaignName);
    const templateCtaUrl = selectedTemplate?.ctaUrl
      .replace("{{register_url}}", "https://www.twimzi.com/add-business")
      .replace("{{business_url}}", "https://www.twimzi.com")
      .replace("{{claim_url}}", "https://www.twimzi.com")
      .replace("{{enquiry_url}}", "https://www.twimzi.com");
    const safeTemplateCtaUrl = templateCtaUrl && /^https:\/\/(www\.)?twimzi\.com(?:[/:?#]|$)/i.test(templateCtaUrl)
      ? templateCtaUrl
      : undefined;
    const html = suppliedHtml || buildBrandedHtml(subject, body, selectedTemplate?.ctaLabel, safeTemplateCtaUrl);

    const campaignType = payload.campaignType === "transactional" ? "transactional" : "marketing";
    const unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.EMAIL_AUTOMATION_CRON_SECRET;
    if (campaignType === "marketing" && !unsubscribeSecret) {
      return NextResponse.json({ error: "Marketing unsubscribe signing is not configured. Set EMAIL_UNSUBSCRIBE_SECRET in Hostinger environment variables." }, { status: 503 });
    }
    if (campaignType === "marketing" && payload.consentConfirmed !== true) {
      return NextResponse.json({ error: "Confirm that every marketing recipient has opted in to receive Twimzi emails. Unsubscribed addresses will always be suppressed." }, { status: 400 });
    }

    const { data: campaign, error: campaignError } = await supabase
      .from("email_campaigns")
      .insert({ name: campaignName, subject, body, campaign_type: campaignType, status: "sending", created_by: user?.id ?? null, started_at: new Date().toISOString(), total_recipients: recipients.length })
      .select("id")
      .single();
    if (campaignError || !campaign) {
      console.error("[admin/send-email] campaign log insert failed", campaignError?.message);
      return NextResponse.json({ error: "Campaign history could not be saved. No email was sent." }, { status: 500 });
    }

    const { data: priorDelivery, error: priorDeliveryError } = await supabase
      .from("email_campaign_recipients")
      .select("status")
      .eq("email", recipients[0])
      .in("status", ["accepted", "queued"])
      .limit(1)
      .maybeSingle();
    if (priorDeliveryError) {
      await supabase.from("email_campaigns").update({ status: "failed", failed_count: recipients.length, completed_at: new Date().toISOString() }).eq("id", campaign.id);
      return NextResponse.json({ error: "Duplicate email history could not be checked. No email was sent." }, { status: 500 });
    }
    const allowResendPreviouslyContacted = payload.allowResendPreviouslyContacted === true;
    if (priorDelivery && !allowResendPreviouslyContacted) {
      const reason = priorDelivery.status === "accepted"
        ? "Already accepted by Hostinger SMTP in an earlier campaign."
        : "A previous campaign still has this address queued; delivery is treated as uncertain to prevent duplicates.";
      await supabase.from("email_campaign_recipients").insert({
        campaign_id: campaign.id, email: recipients[0], status: "suppressed", error_message: reason
      });
      await supabase.from("email_campaigns").update({ status: "completed", accepted_count: 0, failed_count: 1, completed_at: new Date().toISOString() }).eq("id", campaign.id);
      return NextResponse.json({
        ok: true, campaignId: campaign.id, sent: 0, failed: 0, suppressed: 1,
        suppressedRecipients: [{ email: recipients[0], reason }],
        message: "Duplicate skipped. This email address was already accepted or is pending from an earlier campaign."
      }, { status: 207 });
    }

    const { data: preferences, error: preferenceError } = await supabase
      .from("email_preferences")
      .select("email,marketing_consent,unsubscribed_at")
      .in("email", recipients);
    if (preferenceError) {
      await supabase.from("email_campaigns").update({ status: "failed", failed_count: recipients.length, completed_at: new Date().toISOString() }).eq("id", campaign.id);
      return NextResponse.json({ error: "Recipient suppression checks failed. No emails were sent." }, { status: 500 });
    }
    const { data: contactRows, error: contactError } = await supabase
      .from("admin_contact_bank")
      .select("email,email_marketing_consent,email_unsubscribed_at,do_not_contact,archived_at")
      .in("email", recipients);
    if (contactError) {
      await supabase.from("email_campaigns").update({ status: "failed", failed_count: recipients.length, completed_at: new Date().toISOString() }).eq("id", campaign.id);
      return NextResponse.json({ error: "Contact consent and suppression checks failed. No emails were sent." }, { status: 500 });
    }

    const preferenceByEmail = new Map((preferences ?? []).map((row) => [String(row.email).toLowerCase(), row]));
    const contactRowsByEmail = new Map<string, typeof contactRows>();
    for (const row of contactRows ?? []) {
      const key = String(row.email || "").toLowerCase();
      const existing = contactRowsByEmail.get(key) ?? [];
      existing.push(row);
      contactRowsByEmail.set(key, existing);
    }
    const eligibleRecipients = recipients.filter((email) => {
      if (campaignType === "transactional") return true;
      const preference = preferenceByEmail.get(email);
      if (preference?.unsubscribed_at) return false;
      const contactRecords = contactRowsByEmail.get(email);
      if (contactRecords?.length) {
        return contactRecords.some((row) => row.email_marketing_consent === true)
          && !contactRecords.some((row) => row.email_unsubscribed_at || row.do_not_contact || row.archived_at);
      }
      return preference?.marketing_consent === true;
    });
    const suppressedRecipients = recipients.filter((email) => !eligibleRecipients.includes(email));
    const suppressedDetails = suppressedRecipients.map((email) => {
      const preference = preferenceByEmail.get(email);
      const rows = contactRowsByEmail.get(email) ?? [];
      const reason = preference?.unsubscribed_at
        ? "Unsubscribed in email preferences."
        : rows.some((row) => row.email_unsubscribed_at)
          ? "Unsubscribed in the contact bank."
          : rows.some((row) => row.do_not_contact)
            ? "Marked do-not-contact."
            : rows.some((row) => row.archived_at)
              ? "Contact is archived."
              : rows.length && !rows.some((row) => row.email_marketing_consent === true)
                ? "No recorded email marketing opt-in in the contact bank."
                : "No valid recorded marketing opt-in.";
      return { email, reason };
    });
    if (suppressedRecipients.length) {
      await supabase.from("email_campaign_recipients").insert(suppressedDetails.map(({ email, reason }) => ({
        campaign_id: campaign.id, email, status: "suppressed", error_message: reason
      })));
    }
    if (eligibleRecipients.length) {
      await supabase.from("email_campaign_recipients").insert(eligibleRecipients.map((email) => ({
        campaign_id: campaign.id, email, status: "queued"
      })));
    }

    let sent = 0;
    const failed: Array<{ email: string; reason: string }> = [];
    for (const recipient of eligibleRecipients) {
      try {
        let personalizedBody = body.replace(/\{\{name\}\}/g, "there");
        let personalizedHtml = suppliedHtml || buildBrandedHtml(subject, personalizedBody, selectedTemplate?.ctaLabel, safeTemplateCtaUrl);
        if (campaignType === "marketing" && unsubscribeSecret) {
          const token = createHmac("sha256", unsubscribeSecret).update(recipient).digest("base64url");
          const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.twimzi.com").replace(/\/$/, "");
          const unsubscribeUrl = site + "/api/email/unsubscribe?email=" + encodeURIComponent(recipient) + "&token=" + token;
          personalizedBody += "\n\n---\nTo stop receiving Twimzi marketing emails, unsubscribe here: " + unsubscribeUrl;
          personalizedHtml = personalizedHtml.replace("</body>", '<div style="padding:16px 32px 24px;color:#64748b;font-size:12px;text-align:center">You are receiving this promotional email because you opted in to Twimzi updates. <a href="' + escapeEmailHtml(unsubscribeUrl) + '" style="color:#0d9488">Unsubscribe</a></div></body>');
        }
        await sendViaHostinger(recipient, subject, personalizedBody, personalizedHtml);
        sent += 1;
        await supabase.from("email_campaign_recipients").update({ status: "accepted", accepted_at: new Date().toISOString(), provider_message: "Accepted by Hostinger SMTP" }).eq("campaign_id", campaign.id).eq("email", recipient);
      } catch (error) {
        // Log only safe diagnostic details; never log SMTP credentials or message bodies.
        console.error("[admin/send-email] SMTP send failed", {
          recipient,
          error: error instanceof Error ? error.message : "Unknown SMTP error",
        });
        const reason = error instanceof Error ? error.message.slice(0, 500) : "SMTP error";
        failed.push({ email: recipient, reason });
        await supabase.from("email_campaign_recipients").update({ status: "failed", error_message: reason }).eq("campaign_id", campaign.id).eq("email", recipient);
      }
    }
    const campaignStatus = failed.length
      ? (sent ? "partially_sent" : "failed")
      : sent
        ? "sent"
        : "completed";
    await supabase.from("email_campaigns").update({
      status: campaignStatus,
      accepted_count: sent,
      // Suppressions are compliance exclusions, not SMTP delivery failures.
      failed_count: failed.length,
      completed_at: new Date().toISOString(),
    }).eq("id", campaign.id);

    const message = sent > 0
      ? `${sent} of ${recipients.length} emails accepted by Hostinger SMTP for "${campaignName}". ${failed.length} SMTP failed; ${suppressedRecipients.length} suppressed before sending.`
      : failed.length > 0
        ? `No emails were accepted by Hostinger SMTP. ${failed.length} SMTP failure(s); ${suppressedRecipients.length} recipient(s) were suppressed.`
        : `No emails were sent because all ${suppressedRecipients.length} recipient(s) were suppressed before reaching SMTP. ${suppressedDetails.map((item) => item.email + ": " + item.reason).join(" ")}`;

    return NextResponse.json({
      ok: failed.length === 0 && suppressedRecipients.length === 0,
      campaignId: campaign.id,
      sent,
      failed: failed.length,
      suppressed: suppressedRecipients.length,
      failedRecipients: failed,
      suppressedRecipients: suppressedDetails,
      message,
    }, { status: failed.length ? (sent ? 207 : 502) : (suppressedRecipients.length ? 207 : 200) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
