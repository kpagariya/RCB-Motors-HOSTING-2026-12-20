export const site = {
  name: "RCB Motors",
  tagline: "Curated Luxury Automobiles",
  phone: import.meta.env.VITE_PHONE ?? "+91 95555 55632",
  phoneHref: `tel:${(import.meta.env.VITE_PHONE ?? "+91955555632").replace(/[^\d+]/g, "")}`,
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER ?? "91955555632",
  email: import.meta.env.VITE_EMAIL ?? "Info.rightcarbuy@gmail.com",
  whatsappMessage:
    "Hello RCB Motors, I would like to book a private viewing of a car.",
  locations: "Mumbai"
} as const;

export function whatsappHref(
  message: string = site.whatsappMessage,
  number: string = site.whatsappNumber
): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
