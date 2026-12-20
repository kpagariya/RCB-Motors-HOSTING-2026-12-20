import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { BODY_TYPES, BODY_TYPE_LABELS } from "@rcbmotors/shared";
import { useContent } from "../../features/public/api";
import { indianDateTimeParts } from "../../lib/format";
import { site, whatsappHref } from "../../lib/site";
import { socialLinks } from "../../lib/socials";
import { WhatsAppIcon } from "../ui/WhatsAppIcon";
import { GoldRibbon } from "../public/GoldRibbon";
import { Logo } from "./Logo";

const toolLinks = [
  { label: "Compare cars", to: "/compare" },
  { label: "Wishlist", to: "/wishlist" },
  { label: "Finance calculator", to: "/finance" },
  { label: "Book a test drive", to: "/book-test-drive" },
  { label: "Coming soon", to: "/coming-soon" },
  { label: "Sold cars archive", to: "/sold-cars" },
  { label: "Showrooms", to: "/showrooms" },
  { label: "FAQ", to: "/faq" },
  { label: "Journal", to: "/blog" }
] as const;

const exploreLinks = [
  { label: "Home", to: "/" },
  { label: "Our collection", to: "/collection" },
  { label: "Sell your car", to: "/sell-your-car" },
  { label: "Bespoke sourcing", to: "/bespoke-sourcing" },
  { label: "About Us", to: "/about" },
  { label: "Our Founders", to: "/our-founders" },
  { label: "Our Clients", to: "/clients" },
  { label: "Contact", to: "/contact" }
] as const;

export function Footer() {
  const content = useContent();
  const dealership = content.data?.settings.dealership;
  const showrooms = content.data?.showrooms ?? [];

  const phone = dealership?.phone ?? site.phone;
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const email = dealership?.email ?? site.email;
  const whatsappNumber = dealership?.whatsapp ?? site.whatsappNumber;
  const socials = socialLinks(dealership?.socials);

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-surface/40">
      <div
        aria-hidden="true"
        className="hairline absolute inset-x-0 top-0 h-px"
      />
      <GoldRibbon className="absolute -right-10 top-0 h-44 w-[30rem] opacity-30" />
      <div className="container-shell relative grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.7fr_0.75fr_0.85fr_1.15fr] lg:py-20">
        <div>
          <Logo heightClass="h-16 lg:h-20 xl:h-24" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
            A curated collection of pre-owned luxury automobiles, inspected and documented
            before they reach our floor.
          </p>
          <div className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-muted">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
            {showrooms.length > 0
              ? showrooms.map((showroom) => showroom.city).join(" · ")
              : site.locations}
          </div>
          {(dealership?.openingHours ?? "") ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Clock aria-hidden="true" className="h-4 w-4 text-gold" />
              {dealership?.openingHours}
            </p>
          ) : null}
          {socials.length > 0 ? (
            <div className="mt-5 flex items-center gap-3">
              {socials.map(({ key, label, href, Icon }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`RCB Motors on ${label}`}
                  className={
                    key === "instagram"
                      ? "inline-flex h-12 w-12 items-center justify-center rounded-full bg-[linear-gradient(135deg,#feda75_0%,#fa7e1e_30%,#d62976_58%,#962fbf_82%,#4f5bd5_115%)] text-white shadow-[0_10px_28px_-8px_rgb(214_41_118/0.7),inset_0_2px_6px_rgb(255_255_255/0.45),inset_0_-4px_10px_rgb(0_0_0/0.3)] transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:hover:scale-100"
                      : "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-gold/40 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                  }
                >
                  <Icon aria-hidden="true" className={key === "instagram" ? "h-6 w-6" : "h-5 w-5"} />
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <nav aria-label="Footer">
          <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-foreground/70">
            Explore
          </h3>
          <ul className="mt-5 space-y-3">
            {exploreLinks.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-sm text-muted transition-colors hover:text-gold"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Tools and more">
          <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-foreground/70">
            Tools and more
          </h3>
          <ul className="mt-5 space-y-3">
            {toolLinks.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-sm text-muted transition-colors hover:text-gold"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-foreground/70">
            Browse by body type
          </h3>
          <ul className="mt-5 space-y-3">
            {BODY_TYPES.map((bodyType) => (
              <li key={bodyType}>
                <Link
                  to={`/collection?bodyTypes=${bodyType}`}
                  className="text-sm text-muted transition-colors hover:text-gold"
                >
                  {BODY_TYPE_LABELS[bodyType]}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-foreground/70">
            Contact
          </h3>
          <ul className="mt-5 space-y-3 text-sm">
            <li>
              <a
                href={phoneHref}
                className="inline-flex items-center gap-2 text-muted transition-colors hover:text-gold"
              >
                <Phone aria-hidden="true" className="h-4 w-4 text-gold" />
                {phone}
              </a>
            </li>
            <li>
              <a
                href={whatsappHref(undefined, whatsappNumber)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-muted transition-colors hover:text-gold"
              >
                <WhatsAppIcon className="h-4 w-4 text-gold" />
                WhatsApp
              </a>
            </li>
            <li>
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2 whitespace-nowrap text-[0.82rem] text-muted transition-colors hover:text-gold xl:text-sm"
              >
                <Mail aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                {email}
              </a>
            </li>
          </ul>

          {showrooms.length > 0 ? (
            <ul className="mt-6 space-y-4 border-t border-white/10 pt-5">
              {showrooms.map((showroom) => (
                <li key={showroom.id} className="text-sm">
                  <p className="font-medium text-foreground">{showroom.name}</p>
                  <p className="mt-1 leading-relaxed text-muted">
                    {showroom.addressLine1}
                    {showroom.addressLine2 ? `, ${showroom.addressLine2}` : ""}
                    <br />
                    {showroom.city}, {showroom.state} {showroom.pincode}
                  </p>
                  <a
                    href={`tel:${showroom.phone.replace(/[^\d+]/g, "")}`}
                    className="mt-1 inline-block text-gold hover:underline"
                  >
                    {showroom.phone}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-shell flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:flex-nowrap sm:items-center sm:justify-between">
          <p className="whitespace-nowrap">© {indianDateTimeParts(new Date()).year} RCB Motors. All rights reserved.</p>
          <p className="flex flex-nowrap items-center gap-x-4 whitespace-nowrap">
            <Link to="/privacy" className="hover:text-gold">Privacy policy</Link>
            <Link to="/terms" className="hover:text-gold">Terms of use</Link>
            <span className="hidden lg:inline">Prices in INR. Availability confirmed with our showroom team.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
