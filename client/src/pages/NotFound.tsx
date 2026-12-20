import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "../components/layout/Logo";
import { StaggerGroup, StaggerItem } from "../components/motion/Stagger";
import { buttonVariants } from "../components/ui/button-variants";

/**
 * Custom 404: staggered reveal (instant under reduced motion via Stagger),
 * a quiet oversized ghost numeral, and two real ways back into the site.
 */
export function NotFound() {
  return (
    <div className="container-shell relative flex min-h-[70vh] flex-col items-center justify-center overflow-hidden py-20 text-center">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none font-serif text-[clamp(10rem,34vw,22rem)] leading-none text-foreground/[0.045]"
      >
        404
      </span>
      <StaggerGroup delay={0.1} className="relative flex flex-col items-center">
        <StaggerItem>
          <Logo heightClass="h-20" />
        </StaggerItem>
        <StaggerItem>
          <p className="eyebrow mt-8">404</p>
        </StaggerItem>
        <StaggerItem>
          <h1 className="mt-4 font-serif text-[clamp(2.6rem,7vw,5rem)] leading-none">
            This road leads <span className="italic text-gold">nowhere.</span>
          </h1>
        </StaggerItem>
        <StaggerItem>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted">
            The page you were looking for has moved or never existed. The showroom, however,
            is still open.
          </p>
        </StaggerItem>
        <StaggerItem>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/" className={buttonVariants({ variant: "primary", size: "lg" })}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back to RCB Motors
            </Link>
            <Link to="/collection" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Browse the collection
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </StaggerItem>
      </StaggerGroup>
    </div>
  );
}
