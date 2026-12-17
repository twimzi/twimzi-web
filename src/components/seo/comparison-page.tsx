import Link from "next/link";
import { StructuredData } from "@/components/seo/structured-data";

type Row = { topic: string; twimzi: string; competitor: string };
type Faq = { question: string; answer: string };

type Props = {
  competitor: "IndiaMART" | "Justdial";
  title: string;
  intro: string;
  competitorSummary: string;
  rows: Row[];
  faqs: Faq[];
};

export function ComparisonPage({ competitor, title, intro, competitorSummary, rows, faqs }: Props) {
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
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--color-primary)]">Platform comparison</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-5 text-lg leading-8 text-[var(--color-text-secondary)]">{intro}</p>
      </header>
      <section className="mt-10 max-w-4xl">
        <h2 className="text-2xl font-bold">What is each platform generally used for?</h2>
        <p className="mt-4 leading-8 text-[var(--color-text-secondary)]">Twimzi is an Indian local-business discovery platform and B2B directory. It focuses on public business profiles, products, services, offers and direct contact options supplied by businesses. {competitorSummary} Platform features, availability, pricing and terms can change; check each provider's current official information before deciding.</p>
      </section>
      <section className="mt-10">
        <h2 className="text-2xl font-bold">Compare the use cases</h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--color-border)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="bg-[var(--color-secondary)]"><tr><th className="p-4 font-bold">Consideration</th><th className="p-4 font-bold">Twimzi</th><th className="p-4 font-bold">{competitor}</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.topic} className="border-t border-[var(--color-border)] align-top"><th scope="row" className="p-4 font-semibold">{row.topic}</th><td className="p-4 leading-6 text-[var(--color-text-secondary)]">{row.twimzi}</td><td className="p-4 leading-6 text-[var(--color-text-secondary)]">{row.competitor}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="mt-10 max-w-4xl">
        <h2 className="text-2xl font-bold">Which should a business choose?</h2>
        <p className="mt-4 leading-8 text-[var(--color-text-secondary)]">Choose based on your target customers, the type of enquiries you want, the markets you serve and the current terms offered by each platform. A local retailer may prioritise nearby discovery and contact details. A manufacturer may prioritise product specifications, supplier discovery and buyer enquiries. You can evaluate platforms independently and maintain more than one accurate business presence if their terms allow it.</p>
        <p className="mt-4 leading-8 text-[var(--color-text-secondary)]">Twimzi offers a free business-profile submission. Public listing is subject to review, and the presence of a profile does not guarantee leads, ranking, sales or verified supplier status. Twimzi is not a payment processor, escrow service or certification authority.</p>
      </section>
      <section className="mt-10 max-w-4xl rounded-3xl border border-[var(--color-border)] p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)]">
          {faqs.map((faq) => <article key={faq.question} className="py-5"><h3 className="font-bold">{faq.question}</h3><p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{faq.answer}</p></article>)}
        </div>
      </section>
      <section className="mt-10 rounded-3xl bg-[#07183F] p-7 text-white sm:p-9">
        <h2 className="text-2xl font-bold">Try a free Twimzi business profile</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-200">Submit your business details and complete the review process to create a public profile on Twimzi.</p>
        <Link href="/add-business" className="mt-5 inline-flex rounded-full bg-white px-6 py-3 text-sm font-bold text-[#07183F]">Add your business for free</Link>
      </section>
      <StructuredData data={faqSchema} />
    </main>
  );
}
