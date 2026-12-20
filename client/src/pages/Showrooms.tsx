import { Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import type { ShowroomPublic } from "@rcbmotors/shared";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { useContent, usePageSeo } from "../features/public/api";
import { JsonLd } from "../components/seo/JsonLd";
import { usePageSeoEntry } from "../lib/documentMeta";
import { organizationJsonLd } from "../lib/seo";
import { site, whatsappHref } from "../lib/site";

function fullAddress(showroom: ShowroomPublic): string {
  return [
    showroom.addressLine1,
    showroom.addressLine2 ?? "",
    showroom.city,
    showroom.state,
    showroom.pincode
  ]
    .filter(Boolean)
    .join(", ");
}

function directionsUrl(showroom: ShowroomPublic): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress(showroom))}`;
}

function embedUrl(showroom: ShowroomPublic): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(fullAddress(showroom))}&output=embed`;
}

export function Showrooms() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/showrooms", {
    title: "Our Showrooms | RCB Motors",
    description: "Visit RCB Motors. Addresses, hours, maps and directions."
  });

  const content = useContent();
  const showrooms = content.data?.showrooms ?? [];

  return (
    <div className="container-shell py-14 sm:py-18">
      {content.data ? (
        <JsonLd data={organizationJsonLd(content.data.settings, showrooms)} />
      ) : null}
      <p className="eyebrow">Showrooms</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Come and see <span className="italic text-gold">the cars in person.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Private viewings are by appointment, seven days a week. Call ahead and the car you have
        in mind will be ready — or simply arrive during opening hours and ask for the keys.
      </p>

      {content.isPending ? (
        <p className="mt-10 text-sm text-muted" aria-live="polite">Loading showrooms…</p>
      ) : content.isError ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-8" role="alert">
          <p className="font-serif text-2xl">Showrooms could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">Please call us and we will direct you in person.</p>
          <a href={site.phoneHref} className="mt-3 inline-block text-sm text-gold hover:underline">
            {site.phone}
          </a>
        </div>
      ) : showrooms.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="font-serif text-2xl">No showrooms are listed at the moment.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Call or message and we will tell you exactly where to come.
          </p>
        </div>
      ) : (
        <div className="mt-12 grid gap-8">
          {showrooms.map((showroom) => (
            <article
              key={showroom.id}
              className="overflow-hidden rounded-2xl border border-white/10 bg-surface"
            >
              <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
                <div className="p-6 sm:p-8">
                  <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-gold">
                    <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                    {showroom.city}
                  </p>
                  <h2 className="mt-2 font-serif text-3xl">{showroom.name}</h2>
                  <address className="mt-3 text-sm not-italic leading-relaxed text-muted">
                    {showroom.addressLine1}
                    {showroom.addressLine2 ? (
                      <>
                        <br />
                        {showroom.addressLine2}
                      </>
                    ) : null}
                    <br />
                    {showroom.city}, {showroom.state} {showroom.pincode}
                  </address>

                  <dl className="mt-5 space-y-3 text-sm">
                    <div className="flex items-center gap-2.5">
                      <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                      <dd className="text-muted">{showroom.openingHours}</dd>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                      <dd>
                        <a href={`tel:${showroom.phone.replace(/[^\d+]/g, "")}`} className="text-foreground hover:text-gold">
                          {showroom.phone}
                        </a>
                      </dd>
                    </div>
                    {showroom.email ? (
                      <div className="flex items-center gap-2.5">
                        <Mail aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                        <dd>
                          <a href={`mailto:${showroom.email}`} className="break-all text-foreground hover:text-gold">
                            {showroom.email}
                          </a>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="mt-6 flex flex-wrap gap-2">
                    <a
                      href={directionsUrl(showroom)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-semibold text-[#17130a] transition-colors hover:bg-gold-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                    >
                      <Navigation aria-hidden="true" className="h-4 w-4" />
                      Get directions
                    </a>
                    {showroom.mapUrl ? (
                      <a
                        href={showroom.mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-2.5 text-sm text-gold transition-colors hover:bg-gold/10"
                      >
                        <MapPin aria-hidden="true" className="h-4 w-4" />
                        Open in maps
                      </a>
                    ) : null}
                    <a
                      href={whatsappHref(`Hello RCB Motors, I would like to visit ${showroom.name}.`)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-sm text-foreground transition-colors hover:border-gold/40 hover:text-gold"
                    >
                      <WhatsAppIcon className="h-4 w-4 text-gold" />
                      WhatsApp the showroom
                    </a>
                  </div>

                  <Link to="/book-test-drive" className="mt-5 inline-block text-sm text-gold hover:underline">
                    Book a test drive at this showroom
                  </Link>
                </div>

                <div className="min-h-72 border-t border-white/10 lg:border-l lg:border-t-0">
                  <iframe
                    title={`Map showing ${showroom.name}`}
                    src={embedUrl(showroom)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full min-h-72 w-full border-0"
                    allowFullScreen
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
