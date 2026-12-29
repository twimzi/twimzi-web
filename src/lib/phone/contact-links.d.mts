export type E164ContactLinks = { phoneHref: string | null; whatsappHref: string | null };
export function getE164ContactLinks(phone: string | null | undefined, whatsappNumber: string | null | undefined): E164ContactLinks;
