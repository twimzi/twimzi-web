import Link from "next/link";
import {
  BriefcaseBusiness,
  Car,
  Cog,
  Factory,
  GraduationCap,
  HardHat,
  House,
  Laptop,
  MapPin,
  Package,
  ShoppingBag,
  ShoppingCart,
  Scissors,
  Stethoscope,
  Utensils,
  Wheat,
} from "lucide-react";

import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

type Category = {
  id: string;
  parent_id: string | null;
  category_code: string;
  category_name: string;
  slug: string | null;
  description: string | null;
  icon_name: string | null;
  image_media_id: string | null;
  sort_order: number | null;
  is_featured: boolean;
};

function getCategoryIcon(category: Category) {
  const source = [
    category.icon_name,
    category.category_code,
    category.category_name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    source.includes("agri") ||
    source.includes("farm") ||
    source.includes("tractor")
  ) {
    return Wheat;
  }

  if (
    source.includes("auto") ||
    source.includes("car") ||
    source.includes("vehicle")
  ) {
    return Car;
  }

  if (
    source.includes("beauty") ||
    source.includes("salon") ||
    source.includes("cosmetic")
  ) {
    return Scissors;
  }

  if (
    source.includes("construction") ||
    source.includes("building")
  ) {
    return HardHat;
  }

  if (
    source.includes("education") ||
    source.includes("school") ||
    source.includes("college")
  ) {
    return GraduationCap;
  }

  if (
    source.includes("electronic") ||
    source.includes("technology") ||
    source.includes("tech")
  ) {
    return Laptop;
  }

  if (
    source.includes("fashion") ||
    source.includes("apparel") ||
    source.includes("clothing")
  ) {
    return ShoppingBag;
  }

  if (
    source.includes("food") ||
    source.includes("restaurant") ||
    source.includes("hospitality")
  ) {
    return Utensils;
  }

  if (
    source.includes("health") ||
    source.includes("medical") ||
    source.includes("hospital")
  ) {
    return Stethoscope;
  }

  if (source.includes("home") || source.includes("house")) {
    return House;
  }

  if (
    source.includes("industrial") ||
    source.includes("industry")
  ) {
    return Factory;
  }

  if (
    source.includes("professional") ||
    source.includes("business") ||
    source.includes("consult")
  ) {
    return BriefcaseBusiness;
  }

  if (
    source.includes("manufactur") ||
    source.includes("machin")
  ) {
    return Cog;
  }

  if (source.includes("retail") || source.includes("shop")) {
    return ShoppingCart;
  }

  if (
    source.includes("wholesale") ||
    source.includes("distribution") ||
    source.includes("trade")
  ) {
    return Package;
  }

  return MapPin;
}

function getCategoryDescription(category: Category) {
  if (category.description?.trim()) {
    return category.description.trim();
  }

  return `Discover businesses and offerings in ${category.category_name}.`;
}

function getCategoryHref(category: Category) {
  return `/businesses?category=${encodeURIComponent(category.id)}`;
}

const iconTheme = "bg-[#e8edf2] text-[var(--color-primary-dark)]";

type PublicLocation = {
  city: string;
  state: string;
  country: string;
  countryCode: string;
  count: number;
};

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function canonicalCity(value: string) {
  return value.trim().toLowerCase() === "bengaluru" ? "Bangalore" : value.trim();
}

function CountryTicker({ locations }: { locations: PublicLocation[] }) {
  const counts = new Map<string, { country: string; countryCode: string; count: number }>();
  for (const location of locations) {
    const code = location.countryCode.trim().toLowerCase();
    if (!code || !location.country.trim()) continue;
    const current = counts.get(code);
    if (current) current.count += location.count;
    else counts.set(code, { country: location.country, countryCode: code, count: location.count });
  }
  const countries = [...counts.values()]
    .filter((country) => country.count >= 5)
    .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country))
    .slice(0, 20);
  if (countries.length === 0) return null;

  return (
    <div className="mt-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-4">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-text-muted)]">Explore countries with quality public inventory</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {countries.map((country) => (
          <Link
            key={country.countryCode}
            href={`/businesses/country/${encodeURIComponent(`${slugPart(country.country)}-${country.countryCode}`)}`}
            className="inline-flex min-h-10 items-center rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            {country.country} <span className="ml-2 text-xs text-[var(--color-text-muted)]">{country.count}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function CityTicker({ locations }: { locations: PublicLocation[] }) {
  const cities = [...locations]
    .filter((location) => location.city.trim() && location.state.trim() && location.country.trim() && location.count > 0)
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city))
    .slice(0, 24)
    .map((location) => ({
      label: `${location.city}, ${location.state}, ${location.country}`,
      href: location.count >= 5
        ? `/businesses/location/${encodeURIComponent(`${slugPart(canonicalCity(location.city))}-${slugPart(location.state)}-${slugPart(location.country)}`)}`
        : null,
    }));

  if (cities.length === 0) return null;

  const renderCities = (copy: boolean) => cities.map(({ label, href }, index) => {
    const className = "twimzi-city-ticker-item";
    const content = href
      ? <Link className={className} href={href} tabIndex={copy ? -1 : undefined}>{label}</Link>
      : <span className={className} title="More public listings are needed to open this city directory">{label}</span>;

    return (
      <span className="twimzi-city-ticker-entry" key={`${copy ? "copy" : "primary"}-${label}`}>
        {content}
        <span aria-hidden="true" className="twimzi-city-ticker-separator">{index === cities.length - 1 ? "✦" : "•"}</span>
      </span>
    );
  });

  return (
    <div className="twimzi-city-ticker" aria-label="Explore cities with public Twimzi business listings">
      <div className="twimzi-city-ticker-track">
        <div className="twimzi-city-ticker-group">{renderCities(false)}</div>
        <div className="twimzi-city-ticker-group" aria-hidden="true">{renderCities(true)}</div>
      </div>
    </div>
  );
}

export function CategorySection({
  categories,
  locations,
  error = false,
}: {
  categories: Category[];
  locations: PublicLocation[];
  error?: boolean;
}) {
  const sortedCategories = [...categories]
    .filter((category) => !category.parent_id)
    .sort(
      (a, b) =>
        (a.sort_order ?? 9999) -
        (b.sort_order ?? 9999),
    )
    .slice(0, 8);

  return (
    <section className="twimzi-home-section bg-white py-16 sm:py-20">
      <Container>
        <CityTicker locations={locations} />
        <CountryTicker locations={locations} />
        <SectionHeading
          eyebrow="Discover"
          title="Explore by category"
          description="Find the people, businesses, products and services that make your local community work."
        />

        {error ? (
          <div className="mt-10 rounded-2xl border border-red-200 bg-red-50 p-6">
            <h3 className="font-bold text-red-900">
              Unable to load categories
            </h3>

            <p className="mt-2 text-sm leading-6 text-red-700">
              Categories could not be loaded right now. Please try again
              shortly.
            </p>
          </div>
        ) : sortedCategories.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-secondary)] p-10 text-center">
            <h3 className="text-lg font-bold text-[var(--color-text)]">
              No categories available
            </h3>

            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              There are currently no active public categories.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sortedCategories.map((category, index) => {
              const Icon = getCategoryIcon(category);

return (
                <Link
                  key={category.id}
                  href={getCategoryHref(category)}
                  className="twimzi-home-category-card group relative overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-all duration-300 hover:border-[var(--color-primary)]/40 sm:p-6"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-2xl ${iconTheme}`}
                    >
                      <Icon
                        aria-hidden="true"
                        strokeWidth={1.8}
                        className="h-8 w-8"
                      />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-base font-bold leading-6 text-[var(--color-text)] transition-colors group-hover:text-[var(--color-primary-dark)] sm:text-lg">
                        {category.category_name}
                      </h3>

                      <p className="mt-1 line-clamp-3 text-sm leading-5 text-[var(--color-text-muted)]">
                        {getCategoryDescription(category)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--color-primary)] transition-colors">
                      Explore category →
                    </span>

                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] opacity-40 transition-all group-hover:w-5 group-hover:rounded-full group-hover:opacity-100"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-8 text-center">
          <Link
            href="/explore"
            className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-white px-5 py-3 text-sm font-bold text-[var(--color-primary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-secondary)]"
          >
            Explore all categories →
          </Link>
        </div>
      </Container>
    </section>
  );
}