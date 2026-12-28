import Link from "next/link";
import { StructuredData } from "@/components/seo/structured-data";
import { siteConfig } from "@/config/site";

type LandingSection = { heading: string; paragraphs: string[]; bullets?: string[] };
type LandingFaq = { question: string; answer: string };

type Props = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LandingSection[];
  faqs: LandingFaq[];
  primaryLabel?: string;
  path: string;
};

export function EditorialLandingPage({
  eyebrow,
  title,
  intro,
  sections,
  faqs,
  primaryLabel = "Create a free Twimzi business listing",
  path,
}: Props) {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: title, item: `${siteConfig.url}${path}` },
    ],
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-7 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link><span aria-hidden="true"> / </span>
        <span aria-current="page">{title}</span>
      </nav>
      <header className="max-w-4xl">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--color-primary)]">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">{title}</h1>
        <p className="mt-5 text-lg leading-8 text-[var(--color-text-secondary)]">{intro}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/add-business" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-white hover:opacity-90">{primaryLabel}</Link>
          <Link href="/businesses/location/ludhiana-punjab-india" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--color-border)] px-6 py-3 text-sm font-bold text-[var(--color-text)] hover:bg-[var(--color-secondary)]">Explore Ludhiana businesses</Link>
        </div>
      </header>
      <div className="mt-12 max-w-4xl space-y-10">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-2xl font-bold tracking-tight">{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className="mt-4 text-base leading-8 text-[var(--color-text-secondary)]">{paragraph}</p>
            ))}
            {section.bullets ? (
              <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-[var(--color-text-secondary)]">
                {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <section className="mt-12 max-w-4xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)]">
          {faqs.map((item) => (
            <article key={item.question} className="py-5">
              <h3 className="font-bold">{item.question}</h3>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-10 rounded-3xl bg-[#07183F] p-7 text-white sm:p-9">
        <h2 className="text-2xl font-bold">Make your business easier to discover</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-200">Submit your business details on Twimzi. A submitted profile is reviewed before it becomes publicly visible. Keep your address, contact details and business information accurate and up to date.</p>
        <Link href="/add-business" className="mt-5 inline-flex rounded-full bg-white px-6 py-3 text-sm font-bold text-[#07183F] hover:bg-cyan-50">Add your business for free</Link>
      </section>
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={faqSchema} />
    </main>
  );
}
