import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import { EditorialLandingPage } from "@/components/seo/editorial-landing-page";

export const metadata: Metadata = {
  title: "Free Business Listing in Ludhiana | Twimzi",
  description: "Create a free Twimzi profile for your Ludhiana business on a global B2B and local-business discovery platform. Help local customers and business buyers find accurate business information.",
  alternates: { canonical: "/free-business-listing-ludhiana" },
  openGraph: {
    type: "website",
    url: "/free-business-listing-ludhiana",
    title: "Free Business Listing in Ludhiana | Twimzi",
    description: "Learn how Ludhiana shops, service providers and manufacturers can publish accurate profiles on Twimzi, a platform built for local and worldwide business discovery.",
    images: getSocialImageMetadata(),
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Business Listing in Ludhiana | Twimzi",
    description: "Explore how a free Twimzi business profile helps Ludhiana shops, service providers and manufacturers share accurate information online.",
    images: [getSocialImageUrl()]
  },
};

const sections = [
  {
    heading: "What does a free business listing do?",
    paragraphs: [
      "A business listing is a public profile that explains what a business does and how people can contact it. For a business in Ludhiana, a well-maintained profile can give local customers and business buyers a starting point for learning about its products, services and location. It can also make it easier to share one consistent business reference across a website, social profile, email or customer conversation.",
      "Twimzi is a global B2B and local-business discovery platform operated by Fateh Globalink from Ludhiana, Punjab, India. This page focuses on how Ludhiana businesses can submit a free profile; businesses elsewhere can also apply. After review and publication, profiles can present business information and, where available, products, services, offers, photographs and updates."
    ]
  },
  {
    heading: "Who should consider listing?",
    paragraphs: [
      "The directory is designed for many kinds of businesses: neighbourhood shops, cafés, restaurants, salons, boutiques, hotels, repair and home-service providers, professionals, manufacturers, traders, wholesalers and distributors. A listing is most useful when the business can provide clear and current information that helps a customer decide whether to make contact.",
      "Manufacturers and B2B suppliers should describe the products or components they actually make or supply. Local retailers and service providers should explain their location, service area and the best way for customers to reach them. Choose the most accurate business type rather than selecting a category only because it appears popular."
    ]
  },
  {
    heading: "How to create a free Twimzi profile",
    paragraphs: [
      "Start at Twimzi's Add Your Business page. The current form lets you enter the essential business information before account sign-in. When you continue, you will be asked to sign in or create an account and verify your email using the six-digit code shown in the registration flow. Submitted businesses are reviewed before their profiles become public."
    ],
    bullets: [
      "Enter the public business name and choose the correct business type.",
      "Add a complete street address, city, state, country and PIN code.",
      "Capture the required GPS location using the location control.",
      "Provide a working contact email and business phone number.",
      "Add an optional website, business description, keywords and photographs where available.",
      "Complete account sign-in and email verification, then submit the business profile for review."
    ]
  },
  {
    heading: "Make your listing useful to customers",
    paragraphs: [
      "Use a clear business description written for a customer rather than a search engine. State the products or services you offer, the kinds of customers you serve and any relevant location or service coverage. If you are a manufacturer, explain your product range and whether you accept business enquiries. If you are a shop, describe the main product categories. If you provide a service, explain the work you undertake and the areas you cover.",
      "Upload genuine images that represent your business. A readable logo helps people recognise the profile, while a relevant cover photograph can explain the business at a glance. Do not use stock photographs as though they show your premises, staff or products. Keep all images and descriptions accurate."
    ]
  },
  {
    heading: "How enquiries work",
    paragraphs: [
      "Customers can review the information available on a published profile and use the contact methods shown there. These methods depend on what the business has supplied and which features are available. They may include a phone number, website link or WhatsApp contact option. Twimzi does not guarantee that a visitor will contact the business or that an enquiry will result in a sale.",
      "Respond with clear answers about availability, specifications, service scope, prices, delivery, taxes and payment terms. For B2B orders, provide written quotations and confirm commercial conditions directly. A directory listing is a discovery tool, not an escrow service, payment processor or certification of the business."
    ]
  },
  {
    heading: "Build a consistent local presence",
    paragraphs: [
      "A listing works best when the business details match the information used elsewhere online. Keep the same business name, phone number, address and website across your own website and public profiles. Update the profile when the address, service area, product range or contact details change. Link to the listing from your business website and social channels where appropriate.",
      "Ludhiana is one of the locations represented on Twimzi. The platform is designed for worldwide business discovery, while public directory coverage in each city and category depends on eligible businesses being reviewed and published. Category availability depends on real business inventory; an empty category should not be treated as proof that a particular type of business is absent from the city."
    ]
  }
];

const faqs = [
  { question: "Can businesses outside Ludhiana register on Twimzi?", answer: "Yes. Twimzi is designed for worldwide business discovery. This page focuses on Ludhiana listings, while businesses in other locations can also submit a profile. Public visibility depends on review and eligible inventory." },
  { question: "Where can I get a free business listing in Ludhiana?", answer: "You can submit a free business profile on Twimzi through the Add Your Business page. Profiles are reviewed before they become publicly visible." },
  { question: "Does Twimzi charge for a basic business listing?", answer: "The business profile submission described on Twimzi is free. A free listing does not guarantee enquiries, leads, sales or search rankings." },
  { question: "Can manufacturers and wholesalers list on Twimzi?", answer: "Yes. Manufacturers, traders, wholesalers, distributors and other eligible business types can submit profiles with accurate business and contact information." },
  { question: "Can I add products and services?", answer: "Businesses can showcase products, services, offers and updates where the relevant profile features are available." },
  { question: "Will customers be able to message me on WhatsApp?", answer: "WhatsApp contact is available where the business provides the relevant contact option and it is displayed on the published profile." },
  { question: "Are all submitted businesses published automatically?", answer: "No. Submitted businesses are subject to review before public listing. Review timing can vary." }
];

export default function FreeBusinessListingLudhianaPage() {
  return <EditorialLandingPage eyebrow="Free local business listing" title="Free business listing in Ludhiana, Punjab" intro="Learn how Ludhiana shops, cafés, salons, boutiques, hotels, manufacturers, traders and service providers can submit a free Twimzi profile and share useful business information with local customers and buyers." sections={sections} faqs={faqs} path="/free-business-listing-ludhiana" />;
}
