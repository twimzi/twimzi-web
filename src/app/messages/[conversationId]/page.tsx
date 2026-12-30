import type { Metadata } from "next";

import { ChatWindow } from "@/components/messaging/chat-window";

type ConversationPageProps = {
  params: Promise<{
    conversationId: string;
  }>;
};

export const metadata: Metadata = {
  title: "Chat | Twimzi",
  description: "Private messages and business conversations on Twimzi.",
};

export default async function ConversationPage({
  params,
}: ConversationPageProps) {
  const { conversationId } = await params;

  return (
    <main className="h-[calc(100dvh-4rem)] min-h-[520px] bg-[#f7f8fa] px-0 py-0 sm:px-5 sm:py-5 lg:px-8">
      <div className="mx-auto h-full w-full max-w-5xl">
        <ChatWindow conversationId={conversationId} />
      </div>
    </main>
  );
}
