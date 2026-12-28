import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import { EditorialLandingPage } from "@/components/seo/editorial-landing-page";

export const metadata: Metadata = {
  title: "Register a Business Online in Ludhiana | Twimzi",
  description: "Learn how Ludhiana businesses can submit a free Twimzi profile on a global B2B and local-business discovery platform.",
  alternates: { canonical: "/register-business-online-ludhiana" },
  openGraph: {
    type: "website",
    url: "/register-business-online-ludhiana",
    title: "Register a Business Online in Ludhiana | Twimzi",
    description: "A practical guide to creating a free profile for a Ludhiana business on Twimzi, a platform designed for local and worldwide business discovery.",
    images: getSocialImageMetadata(),
  },
  twitter: {
    card: "summary_large_image",
    title: "Register a Business Online in Ludhiana | Twimzi",
    description: "A practical guide to creating a free business profile on Twimzi for customers and buyers discovering businesses in Ludhiana.",
    images: [getSocialImageUrl()],
  },
};

const sections = [
  {
    heading: "Why create an online business profile?",
    paragraphs: [
      "People often search online before visiting a shop, contacting a service provider or asking a manufacturer for a quotation. A useful business profile gives potential customers a place to understand what your business does, where it operates and how to contact you. For a local business in Ludhiana, accurate information can help customers distinguish your business from similarly named shops and service providers.",
      "A profile should answer practical questions: what products or services do you offer, which customers do you serve, where are you located, and what is the best way to reach you? Keep the description factual. Avoid unsupported claims such as being the best, largest or officially certified unless you can substantiate them."
    ]
  },
  {
    heading: "How to register your Ludhiana business on Twimzi",
    paragraphs: [
      "Twimzi provides an online Add Your Business form. You can begin entering your business details before signing in. When you continue, the website asks you to create an account or sign in and verify your email. The current flow uses a six-digit email verification code.",
      "Use the following sequence to prepare a complete submission:"
    ],
    bullets: [
      "Open the Twimzi Add Your Business page.",
      "Enter the correct business name and choose the closest available business type.",
      "Provide the full address, city, state, country and PIN code. For a Ludhiana business, check that the city and Punjab details are accurate.",
      "Use the location control to capture the required GPS location when prompted.",
      "Add the contact email and business phone number, then review the information for typing errors.",
      "Continue with Google or email account verification as offered by the form.",
      "Submit the profile for review. Add or complete optional media and profile details after signing in where needed."
    ]
  },
  {
    heading: "What information should you prepare?",
    paragraphs: [
      "Before starting, keep your public business name, business category, complete address, phone number and a working contact email ready. If your business has a website, prepare its full URL. A concise description should explain the products or services you actually provide, the areas you serve and any useful specialisation. Do not include confidential information or personal details that you do not want displayed publicly.",
      "A clear logo and a good cover photograph can make a profile easier to recognise. Product photographs should show the actual product and should not misrepresent specifications, sizes or availability. Use descriptive image names and alternative text where the publishing interface supports them."
    ]
  },
  {
    heading: "Who can register?",
    paragraphs: [
      "Twimzi is a global B2B and local-business discovery platform operated from Ludhiana, Punjab, India. This guide focuses on Ludhiana businesses, while business owners elsewhere can also submit profiles. Eligible businesses include local shops, cafés, restaurants, salons, boutiques, hotels, manufacturers, traders, wholesalers, distributors, professionals and service providers. Choose the category that best describes the actual activity and provide details customers can verify.",
      "For B2B businesses, describe the product categories and manufacturing or supply activities accurately. Buyers should be able to understand whether you manufacture goods, trade them, distribute them or provide a service. Do not describe a reseller as a manufacturer unless that is accurate."
    ]
  },
  {
    heading: "How customers can discover and contact you",
    paragraphs: [
      "After a submitted business profile has been reviewed and published, customers can discover its public information through Twimzi. Depending on the contact details and features the business has provided, visitors may be able to call, visit its website or start an enquiry through WhatsApp. WhatsApp contact is available only where the relevant contact option has been supplied and is displayed on the profile.",
      "Keep your phone number, address, opening details and product or service descriptions current. Reply to genuine enquiries promptly and confirm prices, stock, service coverage and delivery terms directly with the customer."
    ]
  },
  {
    heading: "A practical checklist for local visibility",
    paragraphs: [
      "An online listing is one part of a broader local presence. Keep the business name and contact information consistent across your website, social profiles and business directories. Link to your Twimzi profile from your website or social pages where appropriate. Share useful updates rather than repeating the same promotional message, and make sure the business description answers the questions customers commonly ask.",
      "Twimzi is designed for worldwide business discovery and is operated from Ludhiana, Punjab, India. This guide focuses on businesses in Ludhiana; business owners in other countries can also submit a profile. Public directory coverage depends on approved inventory in each location. A profile does not guarantee enquiries, rankings or sales, so continue to use the channels that work for your business."
    ]
  }
];

const faqs = [
  { question: "Can businesses outside Ludhiana register on Twimzi?", answer: "Yes. Twimzi is designed for worldwide business discovery. This guide focuses on Ludhiana, but businesses in other locations can also submit a profile. Public visibility begins after review and depends on eligible inventory." },
  { question: "Where can I register my business online in Ludhiana?", answer: "You can submit a free business profile through Twimzi's Add Your Business page. Enter your business details, complete account and email verification, and submit the profile for review." },
  { question: "Is Twimzi business registration free?", answer: "Yes. Businesses can create and submit a free profile on Twimzi. A free listing does not guarantee enquiries, search rankings or sales." },
  { question: "Which businesses can register?", answer: "Local shops, cafés, restaurants, salons, boutiques, hotels, manufacturers, traders, wholesalers, distributors, professionals and service providers can submit eligible profiles." },
  { question: "Do I need a website to register?", answer: "A website is an optional profile enhancement in the current registration form. Prepare your business address and contact details, which are required by the form." },
  { question: "Can customers contact me on WhatsApp?", answer: "Customers can use WhatsApp where the business has provided the relevant contact option and it is available on its published Twimzi profile." },
  { question: "When will my listing become public?", answer: "Submitted businesses are subject to review before public listing. Review and approval timing can vary." }
];

export default function RegisterBusinessOnlineLudhianaPage() {
  return <EditorialLandingPage eyebrow="Ludhiana business registration" title="How to register your business online in Ludhiana" intro="A practical, step-by-step guide for Ludhiana business owners who want to create a free public business profile on Twimzi, share accurate business information and help customers find the right way to contact them." sections={sections} faqs={faqs} path="/register-business-online-ludhiana" />;
}
