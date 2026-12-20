import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function LegalShell({
  eyebrow,
  title,
  intro,
  children
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="container-shell py-14 sm:py-18">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 font-serif text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02]">{title}</h1>
        <p className="mt-5 text-base leading-relaxed text-muted">{intro}</p>
        <div className="mt-10 space-y-10">{children}</div>
        <nav aria-label="Legal pages" className="mt-14 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-6 text-sm">
          <Link to="/privacy" className="text-gold hover:underline">Privacy policy</Link>
          <Link to="/terms" className="text-gold hover:underline">Terms of use</Link>
          <Link to="/contact" className="text-gold hover:underline">Contact us</Link>
        </nav>
      </div>
    </div>
  );
}

export function LegalSection({
  heading,
  children
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="font-serif text-2xl">{heading}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}
