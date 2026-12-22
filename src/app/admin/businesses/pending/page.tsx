import { redirect } from "next/navigation";

// Keep the review queue on the existing Businesses page so it reuses
// the exact same search, pagination, owner-email lookup and moderation actions.
export default function PendingBusinessReviewPage() {
  redirect("/admin/businesses?status=pending");
}
