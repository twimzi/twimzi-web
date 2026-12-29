import { isE164PhoneNumber } from "./phone-number.mjs";

export function getE164ContactLinks(phone, whatsappNumber) {
  const validPhone = isE164PhoneNumber(phone) ? phone : null;
  const validWhatsApp = isE164PhoneNumber(whatsappNumber) ? whatsappNumber : null;
  return {
    phoneHref: validPhone ? "tel:" + validPhone : null,
    whatsappHref: validWhatsApp ? "https://wa.me/" + validWhatsApp.slice(1) : null,
  };
}
