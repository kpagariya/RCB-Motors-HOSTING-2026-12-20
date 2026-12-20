import { Facebook, Instagram, Linkedin, Youtube, type LucideIcon } from "lucide-react";
import type { SiteSettings } from "@rcbmotors/shared";

export interface SocialLink {
  key: "instagram" | "facebook" | "linkedin" | "youtube";
  label: string;
  href: string;
  Icon: LucideIcon;
}

type Socials = SiteSettings["dealership"]["socials"];

/**
 * Accepts whatever is saved in Admin → Settings: a full URL, a bare domain
 * path, an "@handle", or a plain username/company slug.
 */
function normalize(raw: string, bareUrl: (value: string) => string): string {
  const value = raw.trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return bareUrl(value.replace(/^@/, ""));
}

const SOCIAL_DEFS: Array<{
  key: SocialLink["key"];
  label: string;
  Icon: LucideIcon;
  bareUrl: (value: string) => string;
}> = [
  { key: "instagram", label: "Instagram", Icon: Instagram, bareUrl: (v) => `https://instagram.com/${v}` },
  { key: "facebook", label: "Facebook", Icon: Facebook, bareUrl: (v) => `https://facebook.com/${v}` },
  { key: "linkedin", label: "LinkedIn", Icon: Linkedin, bareUrl: (v) => `https://www.linkedin.com/company/${v}` },
  { key: "youtube", label: "YouTube", Icon: Youtube, bareUrl: (v) => `https://www.youtube.com/@${v}` }
];

/** Only the socials with a saved value, in display order. Empty hides the icon. */
export function socialLinks(socials: Socials | undefined): SocialLink[] {
  if (!socials) return [];
  return SOCIAL_DEFS.flatMap((def) => {
    const raw = (socials[def.key] ?? "").trim();
    return raw ? [{ key: def.key, label: def.label, href: normalize(raw, def.bareUrl), Icon: def.Icon }] : [];
  });
}
