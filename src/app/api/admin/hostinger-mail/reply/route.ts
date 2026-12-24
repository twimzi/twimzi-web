import tls from "node:tls";
import { createInterface } from "node:readline";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  const response = await Promise.race([
    connection.nextResponse(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Hostinger SMTP response timed out.")), 15000)),
  ]);
  const code = response.slice(0, 3);
  if (!expected.includes(code)) {
    throw new Error("Hostinger SMTP rejected a command (" + code + "): " + response.replace(/\s+/g, " ").slice(4, 240));
  }
}

function cleanHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeSubject(value: string) {
  const clean = cleanHeader(value);
  return /^[\x20-\x7E]*$/.test(clean) ? clean : "=?UTF-8?B?" + Buffer.from(clean, "utf8").toString("base64") + "?=";
}

function safeMessageId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (candidate.length > 998 || !/^<[^<>\s]+@[^<>\s]+>$/.test(candidate)) return null;
  return candidate;
}

async function sendReply(to: string, subject: string, body: string, inReplyTo: string | null, references: string | null) {
  const host = process.env.HOSTINGER_SMTP_HOST;
  const port = Number(process.env.HOSTINGER_SMTP_PORT || "465");
  const user = process.env.HOSTINGER_SMTP_USER;
  const pass = process.env.HOSTINGER_SMTP_PASS;
  const from = process.env.HOSTINGER_SMTP_FROM || user;
  if (!host || !user || !pass || !from || port !== 465) {
    throw new Error("Hostinger SMTP is not configured. Check the existing Hostinger SMTP environment variables.");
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
    connection.write("MAIL FROM:<" + cleanHeader(from) + ">\r\n");
    await expect(connection, ["250"]);
    connection.write("RCPT TO:<" + cleanHeader(to) + ">\r\n");
    await expect(connection, ["250", "251"]);
    connection.write("DATA\r\n");
    await expect(connection, ["354"]);

    const boundary = "twimzi-reply-" + Date.now().toString(16);
    const encodePart = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();
    const headers = [
      "From: " + cleanHeader(from),
      "To: " + cleanHeader(to),
      "Subject: " + encodeSubject(subject),
      ...(inReplyTo ? ["In-Reply-To: " + inReplyTo] : []),
      ...(references ? ["References: " + references] : inReplyTo ? ["References: " + inReplyTo] : []),
      "MIME-Version: 1.0",
      "Content-Type: multipart/alternative; boundary=\"" + boundary + "\"",
    ];
    const message = [
      ...headers, "", "--" + boundary,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64", "", encodePart(body),
      "--" + boundary,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64", "",
      encodePart("<!doctype html><html><body style=\"font:14px/1.7 Arial,sans-serif;color:#334155\"><p>" + body.split("\n").map((line) => line.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c] || c)).join("<br>") + "</p><hr><p style=\"color:#64748b;font-size:12px\">Twimzi Support<br><a href=\"https://www.twimzi.com\">www.twimzi.com</a></p></body></html>"),
      "--" + boundary + "--", ".", "",
    ].join("\r\n");
    connection.write(message + "\r\n");
    await expect(connection, ["250"]);
    connection.write("QUIT\r\n");
  } finally {
    connection.close();
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: isSuperAdmin, error: roleError } = await supabase.rpc("is_super_admin");
    if (roleError || isSuperAdmin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });

    const payload = await request.json();
    const to = typeof payload.to === "string" ? payload.to.trim().toLowerCase() : "";
    const originalSubject = typeof payload.subject === "string" ? cleanHeader(payload.subject).slice(0, 200) : "";
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254) {
      return NextResponse.json({ error: "The sender's email address is missing or invalid." }, { status: 400 });
    }
    if (!body || body.length > 20000) {
      return NextResponse.json({ error: "Enter a reply of up to 20,000 characters." }, { status: 400 });
    }
    if (!originalSubject) return NextResponse.json({ error: "The original email subject is missing." }, { status: 400 });

    const inReplyTo = safeMessageId(payload.inReplyTo);
    const references = safeMessageId(payload.references);
    const subject = /^re:/i.test(originalSubject) ? originalSubject : "Re: " + originalSubject;
    await sendReply(to, subject, body, inReplyTo, references);
    return NextResponse.json({ ok: true, message: "Reply accepted by Hostinger SMTP.", to, subject });
  } catch (error) {
    console.error("[admin/hostinger-mail/reply] send failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not send reply." }, { status: 502 });
  }
}
