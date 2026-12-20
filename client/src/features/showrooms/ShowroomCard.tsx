import { ArrowUpRight, Clock3, Mail, MapPin, Phone } from "lucide-react";
import type { ShowroomPublic } from "@rcbmotors/shared";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { buttonVariants } from "../../components/ui/button-variants";
import { cn } from "../../lib/utils";

function telHref(phone: string) {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

export function ShowroomCard({
  showroom,
  index
}: {
  showroom: ShowroomPublic;
  index: number;
}) {
  return (
    <Card className="group relative h-full overflow-hidden p-6 transition-colors duration-300 hover:border-gold/25 hover:bg-surface sm:p-8">
      <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent opacity-60" />
      <div className="flex items-center justify-between gap-4">
        <Badge variant="outline">Showroom {String(index + 1).padStart(2, "0")}</Badge>
        <MapPin aria-hidden="true" className="h-4 w-4 text-gold-soft" />
      </div>

      <h3 className="mt-6 font-serif text-[1.85rem] leading-tight text-foreground">
        {showroom.name}
      </h3>

      <address className="mt-3 space-y-0.5 text-sm not-italic leading-relaxed text-muted">
        <p>{showroom.addressLine1}</p>
        {showroom.addressLine2 ? <p>{showroom.addressLine2}</p> : null}
        <p>
          {showroom.city}, {showroom.state} {showroom.pincode}
        </p>
      </address>

      <div className="mt-5 flex items-start gap-2 text-sm text-muted">
        <Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold-soft" />
        <span>{showroom.openingHours}</span>
      </div>

      {showroom.email ? (
        <div className="mt-2 flex items-center gap-2 text-sm text-muted">
          <Mail aria-hidden="true" className="h-4 w-4 text-gold-soft" />
          <a
            href={`mailto:${showroom.email}`}
            className="transition-colors hover:text-gold"
          >
            {showroom.email}
          </a>
        </div>
      ) : null}

      <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-line/10 pt-5">
        <a
          href={telHref(showroom.phone)}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          <Phone aria-hidden="true" className="h-3.5 w-3.5" />
          {showroom.phone}
        </a>
        {showroom.mapUrl ? (
          <a
            href={showroom.mapUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-gold")}
          >
            Directions
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        ) : null}
      </div>
    </Card>
  );
}
