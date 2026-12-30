"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pencil, Trash2, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useTwimziLocation } from "@/components/location/location-provider";

export type CommunityStory = {
  id: string;
  businessId: string;
  caption: string | null;
  imageUrl: string;
  businessName: string;
  businessUrl: string;
  createdAt: string;
  locationLabel?: string | null;
};

type Props = {
  stories: CommunityStory[];
};

type BusinessStoryGroup = {
  key: string;
  businessName: string;
  businessUrl: string;
  locationLabel?: string | null;
  stories: CommunityStory[];
};

function formatStoryDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function CommunityStories({ stories }: Props) {
  const [activeGroup, setActiveGroup] = useState<BusinessStoryGroup | null>(null);
  const [ownedStoryIds, setOwnedStoryIds] = useState<Set<string>>(new Set());
  const [storyActionBusy, setStoryActionBusy] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { nearbyBusinessOrder, nearbyBusinessDistance, status: locationStatus } = useTwimziLocation();

  const groups = stories.reduce<BusinessStoryGroup[]>((result, story) => {
    const key = story.businessUrl || story.businessName;
    const existing = result.find((group) => group.key === key);
    if (existing) {
      existing.stories.push(story);
    } else {
      result.push({
        key,
        businessName: story.businessName,
        businessUrl: story.businessUrl,
        locationLabel: story.locationLabel,
        stories: [story],
      });
    }
    return result;
  }, []);

  const orderedGroups = locationStatus === "granted"
    ? [...groups].sort(
        (a, b) =>
          (nearbyBusinessOrder[a.stories[0]?.businessId] ?? Number.MAX_SAFE_INTEGER) -
          (nearbyBusinessOrder[b.stories[0]?.businessId] ?? Number.MAX_SAFE_INTEGER),
      )
    : groups;

  const activeStory = activeGroup?.stories[activeIndex] ?? null;

  useEffect(() => {
    let cancelled = false;
    async function loadOwnedStories() {
      const supabase = createSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase.from("business_stories").select("id").eq("profile_id", user.id).eq("is_active", true).is("deleted_at", null);
      if (!cancelled) setOwnedStoryIds(new Set((data ?? []).map((row) => row.id)));
    }
    void loadOwnedStories();
    return () => { cancelled = true; };
  }, []);

  async function editActiveStory() {
    if (!activeStory || !ownedStoryIds.has(activeStory.id) || storyActionBusy) return;
    const nextCaption = window.prompt("Edit story caption", activeStory.caption ?? "");
    if (nextCaption === null) return;
    setStoryActionBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("business_stories").update({ caption: nextCaption.trim().slice(0, 500) || null }).eq("id", activeStory.id);
      if (error) throw error;
      setActiveGroup((current) => current ? ({ ...current, stories: current.stories.map((story) => story.id === activeStory.id ? { ...story, caption: nextCaption.trim() || null } : story) }) : current);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to update this story.");
    } finally { setStoryActionBusy(false); }
  }

  async function deleteActiveStory() {
    if (!activeStory || !ownedStoryIds.has(activeStory.id) || storyActionBusy) return;
    if (!window.confirm("Delete this story? It will no longer appear to viewers.")) return;
    setStoryActionBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("business_stories").update({ is_active: false, deleted_at: new Date().toISOString() }).eq("id", activeStory.id);
      if (error) throw error;
      setOwnedStoryIds((current) => { const next = new Set(current); next.delete(activeStory.id); return next; });
      setActiveGroup((current) => {
        if (!current) return current;
        const remaining = current.stories.filter((story) => story.id !== activeStory.id);
        if (!remaining.length) { setActiveIndex(0); setTimeout(() => setActiveGroup(null), 0); return { ...current, stories: [] }; }
        setActiveIndex(Math.min(activeIndex, remaining.length - 1));
        return { ...current, stories: remaining };
      });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to delete this story.");
    } finally { setStoryActionBusy(false); }
  }

  useEffect(() => {
    if (!activeGroup) return;
    const storyCount = activeGroup.stories.length;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveGroup(null);
      if (event.key === "ArrowRight") {
        setActiveIndex((index) => Math.min(index + 1, storyCount - 1));
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((index) => Math.max(index - 1, 0));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeGroup]);

  if (orderedGroups.length === 0) return null;

  function openGroup(group: BusinessStoryGroup) {
    setActiveGroup(group);
    setActiveIndex(0);
  }

  function goNext() {
    if (!activeGroup) return;
    if (activeIndex < activeGroup.stories.length - 1) {
      setActiveIndex((index) => index + 1);
    } else {
      const currentGroupIndex = orderedGroups.findIndex((group) => group.key === activeGroup.key);
      const nextGroup = orderedGroups[currentGroupIndex + 1];
      if (nextGroup) openGroup(nextGroup);
      else setActiveGroup(null);
    }
  }

  function goPrevious() {
    if (!activeGroup) return;
    if (activeIndex > 0) {
      setActiveIndex((index) => index - 1);
    } else {
      const currentGroupIndex = orderedGroups.findIndex((group) => group.key === activeGroup.key);
      const previousGroup = orderedGroups[currentGroupIndex - 1];
      if (previousGroup) {
        setActiveGroup(previousGroup);
        setActiveIndex(previousGroup.stories.length - 1);
      }
    }
  }

  return (
    <>
      <section
        aria-label="Business stories"
        className="twimzi-home-stories twimzi-community-story-rail mx-auto w-full max-w-7xl border-0 bg-transparent px-0 py-1"
      >
        <div className="flex gap-4 overflow-x-auto pb-0 [scrollbar-width:none]">
          {orderedGroups.map((group) => {
            const latestStory = group.stories[0];
            const distanceMeters = nearbyBusinessDistance[latestStory.businessId];
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => openGroup(group)}
                className="group flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-xl p-0.5 text-center transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1879FD] focus-visible:ring-offset-2"
                aria-label={`View ${group.stories.length} stor${group.stories.length === 1 ? "y" : "ies"} from ${group.businessName}`}
              >
                <span className="relative block h-[66px] w-[66px] rounded-full bg-gradient-to-br from-[#F97316] via-[#0D9488] to-[#FDBA74] p-[2px] transition duration-200 group-active:scale-[1.03]">
                  <span className="block h-full w-full rounded-full bg-white p-[2px]">
                    <span className="block h-full w-full overflow-hidden rounded-full bg-slate-100">
                      <img
                        src={latestStory.imageUrl}
                        alt=""
                        className="h-full w-full object-cover transition duration-300 group-active:scale-105"
                        loading="lazy"
                      />
                    </span>
                  </span>
                  {group.stories.length > 1 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#1879FD] px-1 text-[10px] font-bold text-white shadow-sm">
                      {group.stories.length}
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-xs font-semibold text-[#334155] transition group-hover:text-[#1879FD]">
                  {group.businessName}
                </span>
                {group.locationLabel ? <span className="w-full truncate text-[10px] text-slate-500">{group.locationLabel}</span> : null}
                {locationStatus === "granted" && distanceMeters !== undefined ? (
                  <span className="text-[10px] font-medium text-teal-700">
                    {distanceMeters < 1000
                      ? `${Math.round(distanceMeters / 10) * 10} m`
                      : `${(distanceMeters / 1000).toFixed(1)} km`}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {activeGroup && activeStory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
          <button
            type="button"
            aria-label="Close story viewer"
            onClick={() => setActiveGroup(null)}
            className="absolute inset-0 cursor-default bg-slate-950/90"
          />
          <div role="dialog" aria-modal="true" aria-label={`Stories from ${activeGroup.businessName}`} className="relative z-10 flex h-[min(820px,92vh)] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-slate-950 shadow-2xl">
            <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-3">
              {activeGroup.stories.map((story, index) => (
                <span key={story.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
                  <span className={`block h-full rounded-full ${index <= activeIndex ? "bg-white" : "bg-transparent"}`} />
                </span>
              ))}
            </div>

            <div className="absolute inset-x-0 top-4 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent px-4 pb-8 pt-3">
              <div className="flex min-w-0 items-center gap-3">
                <img src={activeGroup.stories[0].imageUrl} alt="" className="h-9 w-9 rounded-full border border-white/60 object-cover" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{activeGroup.businessName}</p>
                  <p className="text-xs text-white/75">{formatStoryDate(activeStory.createdAt)}</p>
                  {activeStory.locationLabel ? <p className="max-w-[220px] truncate text-[10px] text-white/70">{activeStory.locationLabel}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {ownedStoryIds.has(activeStory.id) && <>
                  <button type="button" onClick={() => void editActiveStory()} disabled={storyActionBusy} className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25 disabled:opacity-50" aria-label="Edit story caption"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => void deleteActiveStory()} disabled={storyActionBusy} className="rounded-full bg-red-500/80 p-2 text-white hover:bg-red-500 disabled:opacity-50" aria-label="Delete story"><Trash2 className="h-4 w-4" /></button>
                </>}
                <button type="button" onClick={() => setActiveGroup(null)} className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25" aria-label="Close stories"><X className="h-5 w-5" /></button>
              </div>
            </div>

            <img src={activeStory.imageUrl} alt={activeStory.caption || `Story from ${activeGroup.businessName}`} className="h-full w-full object-contain" />

            <button type="button" onClick={goPrevious} disabled={activeIndex === 0 && orderedGroups.findIndex((group) => group.key === activeGroup.key) === 0} aria-label="Previous story" className="absolute left-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/60 disabled:opacity-30">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={goNext} aria-label="Next story" className="absolute right-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/60">
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pb-5 pt-12">
              {activeStory.caption && <p className="mb-3 whitespace-pre-line text-sm leading-6 text-white">{activeStory.caption}</p>}
              <Link href={activeGroup.businessUrl} onClick={() => setActiveGroup(null)} className="inline-flex rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-100">View business</Link>
            </div>

            <button type="button" onClick={goPrevious} aria-label="Go to previous story area" className="absolute inset-y-16 left-0 z-10 w-1/3 cursor-pointer" />
            <button type="button" onClick={goNext} aria-label="Go to next story area" className="absolute inset-y-16 right-0 z-10 w-1/3 cursor-pointer" />
          </div>
        </div>
      )}
    </>
  );
}
