import { ConversationList } from "@/components/messaging/conversation-list";

export const metadata = {
  title: "Messages | Twimzi",
  description: "Your conversations and business enquiries on Twimzi.",
};

export default function MessagesPage() {
  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-[#f7f8fa] px-0 py-0 sm:px-5 sm:py-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <ConversationList />
      </div>
    </main>
  );
}
