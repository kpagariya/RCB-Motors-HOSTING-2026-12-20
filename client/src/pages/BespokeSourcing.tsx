import { Check, Search, ShieldCheck, Timer } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Textarea } from "../components/ui/Textarea";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { apiPost } from "../lib/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { usePageSeo } from "../features/public/api";
import { site, whatsappHref } from "../lib/site";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

const principles = [
  {
    icon: Search,
    title: "A specific brief",
    body: "Colour, specification, mileage ceiling, ownership history and budget. The clearer the brief, the fewer cars we need to show you."
  },
  {
    icon: ShieldCheck,
    title: "The same standard",
    body: "Anything we source goes through the same inspection and documentation as our own stock. No exceptions for a special request."
  },
  {
    icon: Timer,
    title: "Honest timing",
    body: "Some cars take a fortnight; rare specifications take months. We tell you which one you are asking for rather than promising a date."
  }
];

export function BespokeSourcing() {
  const [submitting, setSubmitting] = useState(false);
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/bespoke-sourcing", {
    title: "Bespoke Sourcing | RCB Motors",
    description: "Tell RCB Motors what you are looking for and we will source it."
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      await apiPost(
        "/leads/enquiries",
        {
          name: String(form.get("name") ?? ""),
          phone: String(form.get("phone") ?? ""),
          email: String(form.get("email") ?? ""),
          message: String(form.get("message") ?? ""),
          source: "CONTACT_PAGE"
        },
        createdParser
      );
      event.currentTarget.reset();
      toast.success("Your brief is with the sourcing team.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The request could not be sent.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-shell py-16 sm:py-24 lg:py-28">
      <p className="eyebrow eyebrow-flanked">Bespoke sourcing</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Looking for one <span className="italic text-gold">particular car.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Not every car we sell is on the floor. If you know the specification you want,
        tell us and we will look for it through the owners, dealers and collectors we
        already work with.
      </p>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {principles.map((principle) => {
          const Icon = principle.icon;
          return (
            <div key={principle.title} className="h-full">
              <div className="luxury-inset h-full rounded-2xl border border-gold/15 bg-surface p-6">
                <Icon className="h-5 w-5 text-gold" />
                <h2 className="mt-4 font-serif text-xl">{principle.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{principle.body}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_0.8fr]">
        <form
          onSubmit={submit}
          className="luxury-inset rounded-2xl border border-gold/20 bg-surface p-6 sm:p-8"
        >
          <h2 className="font-serif text-2xl">Your brief</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input name="name" label="Your name" autoComplete="name" required minLength={2} />
            <Input name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required />
            <Input name="email" label="Email (optional)" type="email" autoComplete="email" wrapperClassName="sm:col-span-2" />
            <Textarea
              name="message"
              label="Your brief"
              required
              minLength={10}
              rows={6}
              placeholder="Make, model, generation, colour, specification, maximum mileage and budget."
              wrapperClassName="sm:col-span-2"
            />
          </div>
          <Button type="submit" className="mt-5 w-full" disabled={submitting}>
            {submitting ? "Sending…" : "Send the brief"}
          </Button>
        </form>

        <div className="luxury-inset rounded-2xl border border-gold/20 bg-surface p-6">
          <h2 className="font-serif text-2xl">What we will ask</h2>
          <ul className="mt-5 space-y-3">
            {[
              "The exact model and generation you want",
              "Which colours and interiors you would accept",
              "A realistic mileage ceiling",
              "Whether a specific service history matters",
              "Your budget, including any planned work",
              "How soon you would like the car"
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-muted">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-white/10 pt-5">
            <a href={whatsappHref("Hello RCB Motors, I have a specific car in mind. Can you help me source it?")} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-gold/40 px-4 py-2.5 text-sm text-gold hover:bg-gold/10">
              <WhatsAppIcon className="h-4 w-4" />
              Discuss on WhatsApp
            </a>
            <a href={site.phoneHref} className="mt-3 block text-center text-xs text-muted hover:text-gold">
              Or call {site.phone}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
