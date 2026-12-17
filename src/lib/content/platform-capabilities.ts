export type PlatformCapability = {
  slug: string;
  code: string;
  name: string;
  icon: "identity" | "catalogue" | "discovery" | "community" | "connect" | "updates";
  shortDescription: string;
  intro: string;
  seoTitle: string;
  metaDescription: string;
  keywords: string[];
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
  audience: string[];
  faqs: { question: string; answer: string }[];
};

export const platformCapabilities: PlatformCapability[] = [
  {
    slug: "digital-business-identity",
    code: "TWZ-SRV-001",
    name: "Digital Business Identity",
    icon: "identity",
    shortDescription: "A dedicated digital profile for your business, with its essential information, location, products, services and contact details in one place.",
    intro: "Give your business a clear, structured presence online. Twimzi brings essential business information together in a profile people can discover, understand and use to connect with you.",
    seoTitle: "Digital Business Identity & Online Profiles | Twimzi",
    metaDescription: "Create a digital business identity on Twimzi. Present your business profile, location, contact details, products and services in one discoverable place.",
    keywords: ["digital business identity", "online business profile India", "digital presence for small business", "MSME digital platform", "business profile online"],
    sections: [
      {
        heading: "One reliable place to present your business",
        paragraphs: [
          "A business profile is often the first introduction a customer or potential business contact has to a company. Twimzi gives businesses a structured place to present who they are, what they offer and how to reach them.",
          "Add your business name, category, description, location and contact information. Where supported, connect your profile with product and service listings so visitors can explore more than a basic directory entry."
        ],
        bullets: ["Business details and category", "Location and contact information", "Connected product and service listings", "A public profile that can be shared online"]
      },
      {
        heading: "Who can use a digital business profile?",
        paragraphs: ["The feature is designed for local shops, manufacturers, wholesalers, traders, service providers, professionals, startups and MSMEs that want a clear digital identity."]
      }
    ],
    audience: ["Small businesses and MSMEs", "Manufacturers and wholesalers", "Retailers and local shops", "Professionals and service providers", "Startups and entrepreneurs"],
    faqs: [
      { question: "What is a digital business identity?", answer: "A digital business identity is an online profile that presents a business's name, category, description, location, contact information and offerings in one accessible place." },
      { question: "How can I create a business profile on Twimzi?", answer: "Start from Twimzi's business listing or registration journey, provide your business information and complete the profile details requested on the platform." },
      { question: "Is a Twimzi business profile useful for a small business?", answer: "A structured profile gives a small business a shareable online presence and helps people understand its location, contact details and offerings." }
    ]
  },
  {
    slug: "product-service-showcase",
    code: "TWZ-SRV-002",
    name: "Product & Service Showcase",
    icon: "catalogue",
    shortDescription: "Present products and services through organised digital listings with images, descriptions and useful business information.",
    intro: "Make it easier for people to understand what your business offers. Twimzi connects product and service showcases with business profiles so visitors can explore offerings and find the business behind them.",
    seoTitle: "Digital Product & Service Catalogue for Businesses | Twimzi",
    metaDescription: "Showcase products and services on Twimzi with digital listings, images and descriptions. Help customers and business buyers explore your offerings.",
    keywords: ["digital product catalogue", "online product showcase", "service catalogue for business", "manufacturer product listing", "digital storefront India"],
    sections: [
      {
        heading: "Make your offerings easier to explore",
        paragraphs: [
          "A clear product or service listing helps visitors understand what a business provides before they make contact. Twimzi gives businesses a digital space to organise their offerings and connect them to their business profile.",
          "Use relevant names, images, descriptions and product or service details. Keep information accurate and up to date so customers and potential business buyers can make better-informed enquiries."
        ],
        bullets: ["Product and service listings", "Images and descriptive information", "Offerings connected to a business profile", "A browsable digital catalogue"]
      },
      {
        heading: "Designed for many types of businesses",
        paragraphs: ["Manufacturers can present product ranges, wholesalers can display available lines, retailers can introduce products, and service providers can explain the work they offer."]
      }
    ],
    audience: ["Manufacturers and industrial suppliers", "Wholesalers and distributors", "Retailers and shop owners", "Exporters and traders", "Professional and local service providers"],
    faqs: [
      { question: "Can I showcase products on Twimzi?", answer: "Businesses can create product listings on Twimzi and present relevant product information through their business presence." },
      { question: "What should a digital product catalogue include?", answer: "A useful catalogue includes accurate product names, clear images, descriptions, relevant specifications and the business information needed to make an enquiry." },
      { question: "Can service providers list their services too?", answer: "Yes. Twimzi supports service listings so providers can describe the services they offer and connect those listings with their business profile." }
    ]
  },
  {
    slug: "local-business-discovery",
    code: "TWZ-SRV-003",
    name: "Local Business Discovery",
    icon: "discovery",
    shortDescription: "Explore businesses by category and location, including local shops, manufacturers, suppliers, professionals and service providers.",
    intro: "Find relevant businesses without searching across disconnected places. Twimzi brings public business profiles and their offerings into a discovery experience organised around categories and locations.",
    seoTitle: "Local Business Discovery & Directory in India | Twimzi",
    metaDescription: "Discover local businesses in India on Twimzi. Explore shops, manufacturers, suppliers, professionals and service providers by category and location.",
    keywords: ["find local businesses India", "Indian business directory", "business discovery platform", "find manufacturers India", "nearby shops and services"],
    sections: [
      {
        heading: "Discover businesses by what they do and where they are",
        paragraphs: [
          "Finding the right business often starts with a category, a product need or a location. Twimzi is designed to help people explore public business profiles and discover relevant businesses across different categories.",
          "Browse available profiles, review the information businesses publish and follow the contact details provided by each business. Listings and availability can change, so confirm important details directly with the business."
        ],
        bullets: ["Explore public business profiles", "Browse by available business categories", "Discover businesses across locations", "Move from a profile to its listed products and services"]
      },
      {
        heading: "A discovery experience for people and businesses",
        paragraphs: ["Customers can use discovery to find local options. Business buyers can explore manufacturers, wholesalers and suppliers. Professionals and service providers can make their public business information easier to find."]
      }
    ],
    audience: ["Consumers and local communities", "Business buyers and procurement teams", "People searching for local services", "Entrepreneurs and professionals"],
    faqs: [
      { question: "How do I find local businesses on Twimzi?", answer: "Use Twimzi's business discovery and search experience to explore public business profiles by available categories and locations." },
      { question: "Can I find manufacturers and suppliers on Twimzi?", answer: "You can explore public business profiles, including manufacturers, wholesalers, traders and suppliers that have listed their businesses on the platform." },
      { question: "Are all businesses and details guaranteed to be available?", answer: "Discovery depends on businesses that have published public listings. Contact the business directly to confirm current details, availability and terms." }
    ]
  },
  {
    slug: "business-community-network",
    code: "TWZ-SRV-004",
    name: "Business Community Network",
    icon: "community",
    shortDescription: "A shared digital community for entrepreneurs, business owners and professionals to exchange ideas, updates and knowledge.",
    intro: "Business is built through relationships as well as transactions. Twimzi's community brings people with business interests together to share updates, take part in discussions and learn from one another.",
    seoTitle: "Business Community & Entrepreneur Network in India | Twimzi",
    metaDescription: "Join a business community on Twimzi. Connect with entrepreneurs, MSMEs, business owners and professionals through discussions and shared updates.",
    keywords: ["business community India", "entrepreneur network India", "MSME community", "business networking platform", "small business community"],
    sections: [
      {
        heading: "A place for useful business conversations",
        paragraphs: [
          "Business owners often need more than a listing: they need places to exchange practical knowledge, share experiences and stay aware of what is happening in their wider business community.",
          "Twimzi provides community features for business-related posts and discussions. Participate constructively, share relevant updates and discover perspectives from other members."
        ],
        bullets: ["Community posts and discussions", "Business-related updates and ideas", "Interactions with entrepreneurs and professionals", "A shared space for local business conversations"]
      },
      {
        heading: "Built for a broad business community",
        paragraphs: ["The community is intended for entrepreneurs, startup founders, MSMEs, manufacturers, traders, retailers, professionals and people interested in business."]
      }
    ],
    audience: ["Entrepreneurs and startup founders", "MSMEs and business owners", "Manufacturers, traders and retailers", "Professionals and independent experts"],
    faqs: [
      { question: "What is the Twimzi Business Community?", answer: "It is a digital community where members can share business-related posts, participate in discussions and interact around ideas and updates." },
      { question: "Who can join a business community on Twimzi?", answer: "Entrepreneurs, business owners, professionals, startups, MSMEs and other people interested in business can participate, subject to the platform's account and community rules." },
      { question: "Can I share business updates with the community?", answer: "Twimzi community features support sharing business-related posts and updates in accordance with the platform's content guidelines." }
    ]
  },
  {
    slug: "business-supplier-connect",
    code: "TWZ-SRV-005",
    name: "Business & Supplier Connect",
    icon: "connect",
    shortDescription: "Explore manufacturers, suppliers, wholesalers, traders and other businesses to identify relevant B2B connections.",
    intro: "Make business-to-business discovery more accessible. Twimzi helps buyers and businesses explore public profiles and product information from manufacturers, suppliers, wholesalers and traders.",
    seoTitle: "Find B2B Suppliers & Manufacturers in India | Twimzi",
    metaDescription: "Explore B2B businesses on Twimzi. Discover manufacturers, suppliers, wholesalers, distributors and traders through business profiles and product listings.",
    keywords: ["B2B directory India", "find suppliers India", "manufacturer directory India", "wholesale suppliers", "B2B business discovery"],
    sections: [
      {
        heading: "Discover potential business connections",
        paragraphs: [
          "Identifying a relevant supplier or manufacturer can take time. Twimzi brings business profiles and product information into one discovery ecosystem so buyers and businesses can explore potential connections.",
          "Review the public information provided by each business, explore its listed offerings and use the available contact details to discuss requirements directly. Twimzi discovery does not replace supplier due diligence, quotations, contracts or verification."
        ],
        bullets: ["Explore manufacturer and supplier profiles", "Browse wholesale and trading businesses", "Review listed products and business details", "Contact businesses directly to discuss requirements"]
      },
      {
        heading: "For buyers, suppliers and growing businesses",
        paragraphs: ["The experience is relevant to manufacturers, importers, exporters, distributors, wholesalers, retailers, procurement teams and entrepreneurs looking to discover businesses across industries."]
      }
    ],
    audience: ["Manufacturers and industrial businesses", "Suppliers and distributors", "Wholesalers and traders", "Importers and exporters", "Business buyers and procurement teams"],
    faqs: [
      { question: "Can I find B2B suppliers on Twimzi?", answer: "Twimzi lets visitors explore public business profiles and product listings from suppliers, manufacturers, wholesalers and traders who have listed on the platform." },
      { question: "Does Twimzi guarantee a supplier or a transaction?", answer: "No. Twimzi supports business discovery. Buyers should independently verify suppliers, product specifications, certifications, pricing, payment terms and delivery arrangements." },
      { question: "Who can benefit from B2B business discovery?", answer: "Manufacturers, suppliers, distributors, wholesalers, importers, exporters, retailers and procurement teams can use business discovery to explore potential connections." }
    ]
  },
  {
    slug: "business-updates-offers",
    code: "TWZ-SRV-006",
    name: "Business Updates & Offers Hub",
    icon: "updates",
    shortDescription: "A place for businesses to publish announcements, stories, new arrivals, updates and special offers.",
    intro: "Keep business information current and give people a reason to revisit. Twimzi brings business posts, stories and offers together with the profiles and offerings they relate to.",
    seoTitle: "Business Updates, Stories & Offers Platform | Twimzi",
    metaDescription: "Explore business updates, stories, new arrivals and offers on Twimzi. Follow local businesses, discover new products and find current offers.",
    keywords: ["business updates platform", "business offers India", "local business offers", "business stories", "business announcement platform"],
    sections: [
      {
        heading: "Share what is new in your business",
        paragraphs: [
          "Businesses change every day: products arrive, services evolve, announcements are made and offers become available. Twimzi gives businesses publishing features to share relevant updates with people exploring the platform.",
          "Posts, stories and offers help visitors see more current information connected with a business. Offer details, validity, stock and conditions are provided by the business and should be checked before purchase."
        ],
        bullets: ["Business posts and announcements", "Stories and day-to-day updates", "New arrivals and product updates", "Special offers published by businesses"]
      },
      {
        heading: "Useful for businesses and customers",
        paragraphs: ["Retailers, shops, manufacturers, restaurants and service providers can share relevant updates. Customers can explore the latest information and review offer terms directly with the business."]
      }
    ],
    audience: ["Retailers and local shops", "Manufacturers and brands", "Restaurants and service providers", "Customers looking for current business updates"],
    faqs: [
      { question: "Can businesses publish offers on Twimzi?", answer: "Businesses can use the platform's offer features to publish offer information, subject to applicable platform rules." },
      { question: "What kind of business updates can be shared?", answer: "Businesses can share relevant announcements, stories, new arrivals, product updates and other business-related information using the available publishing features." },
      { question: "Are offers on Twimzi always current?", answer: "Offer validity and conditions are controlled by the publishing business. Check the offer details and confirm availability directly before relying on an offer." }
    ]
  }
];
