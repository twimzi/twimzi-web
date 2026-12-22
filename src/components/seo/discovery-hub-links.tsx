import Link from "next/link";

const discoveryLinks = [
  { href: "/businesses", label: "Browse business profiles", description: "Find manufacturers, traders, suppliers and local businesses." },
  { href: "/products", label: "Explore products", description: "Discover products published by listed businesses." },
  { href: "/services", label: "Find services", description: "Browse services shared by local professionals and providers." },
  { href: "/offers", label: "View business offers", description: "Explore current promotions and seller-published deals." },
];

export function DiscoveryHubLinks() {
  return (
    <nav aria-label="Explore more on Twimzi" className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h2 className="text-lg font-bold text-[var(--color-text)]">Explore more on Twimzi</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {discoveryLinks.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="font-semibold text-[var(--color-primary)] hover:underline">
                {item.label}
              </Link>
              <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">{item.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
