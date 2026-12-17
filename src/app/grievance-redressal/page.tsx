import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "Grievance Redressal Policy | Twimzi",
  description: "Find how to raise a grievance with Twimzi, what details to include and how platform-related complaints are handled.",
  alternates: { canonical: "/grievance-redressal" },
  openGraph: { type: "website", url: "/grievance-redressal", title: "Grievance Redressal Policy | Twimzi", description: "Find how to raise a grievance with Twimzi, what details to include and how platform-related complaints are handled. Learn how these requirements apply to…" },
  twitter: { card: "summary_large_image", title: "Grievance Redressal Policy | Twimzi", description: "Find how to raise a grievance with Twimzi, what details to include and how platform-related complaints are handled. Learn how these requirements apply to…" },
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="grievance_redressal_policy"
      title="Grievance Redressal Policy"
    />
  );
}