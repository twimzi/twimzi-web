"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, MessageCircle, SlidersHorizontal } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ConversationSummary = {
  conversation_id: string;
  conversation_type: string;
  business_id: string | null;
  customer_profile_id: string | null;
  title: string | null;
  counterpart_profile_id: string | null;
  counterpart_name: string;
  counterpart_is_business: boolean;
  counterpart_business_name: string | null;
  counterpart_avatar_media_id: string | null;
  last_message_id: string | null;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
};

function formatConversationTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  const difference = now.getTime() - date.getTime();
  if (difference >= 0 && difference < 7 * 24 * 60 * 60 * 1000) {
    return date.toLocaleDateString([], { weekday: "short" });
  }
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

function getDisplayName(item: ConversationSummary): string {
  return item.counterpart_business_name || item.title || item.counterpart_name || "Twimzi User";
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "T";
}

export function ConversationList() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [avatarUrls, setAvatarUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const loadConversations = useCallback(async () => {
    setError("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setAuthenticated(false);
      setItems([]);
      setLoading(false);
      return;
    }
    setAuthenticated(true);
    const { data, error: queryError } = await supabase.rpc("get_my_conversation_summaries");
    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }
    const conversations = (data ?? []) as ConversationSummary[];
    setItems(conversations);
    const mediaIds = Array.from(new Set(conversations.map((item) => item.counterpart_avatar_media_id).filter((id): id is string => Boolean(id))));
    if (mediaIds.length) {
      const { data: mediaRows } = await supabase.from("media").select("id,bucket_name,object_path,is_public").in("id", mediaIds).eq("is_public", true);
      const urls: Record<string, string> = {};
      for (const media of mediaRows ?? []) {
        if (!media.bucket_name || !media.object_path) continue;
        const { data: publicUrl } = supabase.storage.from(media.bucket_name).getPublicUrl(media.object_path);
        if (publicUrl?.publicUrl) urls[media.id] = publicUrl.publicUrl;
      }
      setAvatarUrls(urls);
    } else {
      setAvatarUrls({});
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      await loadConversations();
      if (cancelled) return;
    };
    void initialize();
    const channel = supabase
      .channel("twimzi-conversation-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void loadConversations();
      })
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [loadConversations, supabase]);

  const unreadTotal = items.reduce((total, item) => total + (Number(item.unread_count) || 0), 0);
  const filteredItems = items.filter((item) => {
    const name = getDisplayName(item).toLowerCase();
    const preview = (item.last_message || "").toLowerCase();
    const matchesSearch = !search.trim() || name.includes(search.trim().toLowerCase()) || preview.includes(search.trim().toLowerCase());
    return matchesSearch && (filter === "all" || Number(item.unread_count) > 0);
  });

  if (!authenticated) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-teal-700"><MessageCircle size={28} /></div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">Your messages</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Sign in to view conversations and connect with businesses and people on Twimzi.</p>
        <Link href="/login?next=/messages" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-teal-700 px-6 text-sm font-semibold text-white hover:bg-teal-800">Sign in</Link>
      </div>
    );
  }

  return (
    <section className="min-h-[calc(100dvh-4rem)] overflow-hidden border-x border-slate-200 bg-white sm:min-h-0 sm:rounded-2xl sm:border sm:shadow-sm">
      <div className="border-b border-slate-100 px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Messages</h1>
            <p className="mt-1 text-sm text-slate-500">Your conversations on Twimzi</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-700"><MessageCircle size={21} /></div>
        </div>
        <label className="mt-5 flex h-11 items-center gap-3 rounded-xl bg-slate-100 px-3.5 text-slate-500 focus-within:ring-2 focus-within:ring-teal-600/30">
          <Search size={18} className="shrink-0" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500" />
          <SlidersHorizontal size={17} className="shrink-0 text-slate-400" />
        </label>
        <div className="mt-4 flex items-center gap-5 border-b border-slate-100">
          <button type="button" onClick={() => setFilter("all")} className={`relative pb-3 text-sm font-semibold transition ${filter === "all" ? "text-teal-700" : "text-slate-500 hover:text-slate-800"}`}>
            All
            {filter === "all" ? <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-teal-600" /> : null}
          </button>
          <button type="button" onClick={() => setFilter("unread")} className={`relative flex items-center gap-1.5 pb-3 text-sm font-semibold transition ${filter === "unread" ? "text-teal-700" : "text-slate-500 hover:text-slate-800"}`}>
            Unread
            {unreadTotal > 0 ? <span className="rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">{unreadTotal > 99 ? "99+" : unreadTotal}</span> : null}
            {filter === "unread" ? <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-teal-600" /> : null}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-1 p-3 sm:p-4">
          {[1, 2, 3, 4, 5].map((item) => <div key={item} className="flex animate-pulse gap-3 rounded-xl p-3"><div className="h-14 w-14 rounded-full bg-slate-100" /><div className="min-w-0 flex-1 pt-2"><div className="h-3.5 w-36 rounded bg-slate-100" /><div className="mt-3 h-3 w-3/4 rounded bg-slate-100" /></div></div>)}
        </div>
      ) : error ? (
        <div className="p-5">
          <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">Unable to load messages. <span className="block break-words text-xs">{error}</span></div>
          <button type="button" onClick={() => { setLoading(true); void loadConversations(); }} className="mt-3 min-h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700">Try again</button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex min-h-[42vh] flex-col items-center justify-center px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500"><MessageCircle size={24} /></div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">{search ? "No matching conversations" : filter === "unread" ? "You're all caught up" : "No conversations yet"}</h2>
          <p className="mt-1 max-w-xs text-sm leading-6 text-slate-500">{search ? "Try another name or keyword." : filter === "unread" ? "Unread messages will appear here." : "Start a conversation from any business profile."}</p>
          {!search && filter === "all" ? <Link href="/businesses" className="mt-5 inline-flex min-h-10 items-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white">Explore businesses</Link> : null}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filteredItems.map((item) => {
            const displayName = getDisplayName(item);
            const unreadCount = Number(item.unread_count) || 0;
            return (
              <Link key={item.conversation_id} href={`/messages/${item.conversation_id}`} className="group flex min-h-[82px] items-center gap-3 px-4 py-3 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 sm:px-6">
                <div className="relative shrink-0">
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-teal-100 to-cyan-100 text-base font-bold text-teal-800 ring-1 ring-slate-200">
                    {item.counterpart_avatar_media_id && avatarUrls[item.counterpart_avatar_media_id] ? <Image src={avatarUrls[item.counterpart_avatar_media_id]} alt={displayName + " profile"} width={56} height={56} unoptimized className="h-full w-full object-cover" /> : getInitial(displayName)}
                  </div>
                  {unreadCount > 0 ? <span className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-white bg-teal-600" aria-label="Unread messages" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate text-[15px] ${unreadCount ? "font-bold text-slate-950" : "font-semibold text-slate-800"}`}>{displayName}</p>
                    <span className={`shrink-0 text-xs ${unreadCount ? "font-semibold text-teal-700" : "text-slate-400"}`}>{formatConversationTime(item.last_message_at)}</span>
                  </div>
                  <div className="mt-1 flex min-w-0 items-center gap-2">
                    <p className={`min-w-0 flex-1 truncate text-sm ${unreadCount ? "font-medium text-slate-700" : "text-slate-500"}`}>{item.last_message || "Start the conversation"}</p>
                    {unreadCount > 0 ? <span className="shrink-0 rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
                  </div>
                  {item.counterpart_is_business ? <p className="mt-1 text-[11px] font-medium text-teal-700">Business account</p> : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
