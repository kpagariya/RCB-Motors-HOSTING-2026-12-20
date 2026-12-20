import { useLocation } from "react-router-dom";
import { useSettings } from "../../features/public/api";
import { site, whatsappHref } from "../../lib/site";
import { socialLinks } from "../../lib/socials";
import { cn } from "../../lib/utils";
import { WhatsAppIcon } from "../ui/WhatsAppIcon";

/**
 * Floating corner actions, bottom-right: the saved social profiles
 * (Instagram, Facebook, LinkedIn, YouTube — only those filled in
 * Admin → Settings) stacked above the main WhatsApp button.
 * WhatsApp number and socials come from public settings (env-backed).
 */
export function FloatingWhatsApp() {
  const { pathname } = useLocation();
  const settings = useSettings();
  const number = settings.data?.dealership.whatsapp ?? site.whatsappNumber;
  const socials = socialLinks(settings.data?.dealership.socials);
  const isHome = pathname === "/";

  // Vehicle pages carry their own sticky WhatsApp action (mobile bottom bar).
  if (/^\/(collection|cars)\/[^/]+$/.test(pathname)) return null;

  return (
    <div
      className="fixed right-5 z-40 flex flex-col items-center gap-3"
      style={{ bottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
    >
      {socials.map(({ key, label, href, Icon }) => (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`RCB Motors on ${label}`}
          className={cn(
            "animate-tray-in relative grid place-items-center overflow-hidden rounded-full transition-transform duration-200 hover:scale-105 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100",
            isHome ? "h-12 w-12" : key === "instagram" ? "h-14 w-14" : "h-11 w-11",
            key === "instagram"
              ? "bg-[linear-gradient(135deg,#feda75_0%,#fa7e1e_30%,#d62976_58%,#962fbf_82%,#4f5bd5_115%)] text-white shadow-[0_12px_32px_-8px_rgb(214_41_118/0.7),inset_0_2px_6px_rgb(255_255_255/0.45),inset_0_-4px_10px_rgb(0_0_0/0.3)] after:absolute after:inset-0 after:bg-[linear-gradient(115deg,transparent_32%,rgb(255_255_255/0.4)_50%,transparent_68%)] after:translate-x-[-130%] after:transition-transform after:duration-700 hover:after:translate-x-[130%] motion-reduce:after:transition-none"
              : "border border-white/10 bg-surface-raised/90 text-gold shadow-lift backdrop-blur hover:border-gold/40"
          )}
        >
          <span className="relative z-10 grid place-items-center">
            <Icon
              aria-hidden="true"
              className={
                isHome
                  ? "h-6 w-6"
                  : key === "instagram"
                    ? "h-7 w-7"
                    : "h-5 w-5"
              }
            />
          </span>
        </a>
      ))}
      <a
        href={whatsappHref(
          "Hello RCB Motors, I would like to enquire about a car from the collection.",
          number
        )}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with RCB Motors on WhatsApp"
        className={cn(
          "animate-tray-in relative grid place-items-center overflow-hidden rounded-full bg-[linear-gradient(135deg,#43e88d_0%,#25d366_45%,#0e9f5f_100%)] text-white shadow-[0_12px_32px_-8px_rgb(37_211_102/0.7),inset_0_2px_6px_rgb(255_255_255/0.45),inset_0_-4px_10px_rgb(0_0_0/0.28)] transition-transform duration-200 after:absolute after:inset-0 after:bg-[linear-gradient(115deg,transparent_32%,rgb(255_255_255/0.4)_50%,transparent_68%)] after:translate-x-[-130%] after:transition-transform after:duration-700 hover:scale-105 hover:after:translate-x-[130%] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:animate-none motion-reduce:transition-none motion-reduce:after:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100",
          isHome ? "h-12 w-12" : "h-14 w-14"
        )}
      >
        <span className="relative z-10 grid place-items-center">
          <WhatsAppIcon className={isHome ? "h-6 w-6" : "h-7 w-7"} />
        </span>
      </a>
    </div>
  );
}
