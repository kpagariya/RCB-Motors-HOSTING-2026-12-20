import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Textarea } from "../components/ui/Textarea";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { apiPost } from "../lib/api";
import { useContent, usePageSeo } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { site, whatsappHref } from "../lib/site";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

export function Contact() {
  const content = useContent();
  const pageSeo = usePageSeo();
  const [submitting, setSubmitting] = useState(false);
  usePageSeoEntry(pageSeo.data, "/contact", {
    title: "Contact RCB Motors",
    description: "Call, message or visit RCB Motors."
  });

  const settings = content.data?.settings.dealership;
  const showrooms = content.data?.showrooms ?? [];
  const faqs = content.data?.faqs ?? [];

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
      toast.success("Thank you. The team will be in touch shortly.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The message could not be sent.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Come and see <span className="italic text-gold">the cars.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Private viewings are by appointment, seven days a week. Call, message or write and
        we will arrange a time that suits you.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <a href={site.phoneHref} className="rounded-2xl border border-white/10 bg-surface p-5 transition-colors hover:border-gold/30">
          <Phone className="h-5 w-5 text-gold" />
          <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted">Call</p>
          <p className="mt-1 text-sm text-foreground">{settings?.phone ?? site.phone}</p>
        </a>
        <a href={whatsappHref(undefined, settings?.whatsapp)} target="_blank" rel="noreferrer" className="rounded-2xl border border-white/10 bg-surface p-5 transition-colors hover:border-gold/30">
          <WhatsAppIcon className="h-5 w-5 text-gold" />
          <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted">WhatsApp</p>
          <p className="mt-1 text-sm text-foreground">Message the team</p>
        </a>
        <a href={`mailto:${settings?.email ?? site.email}`} className="rounded-2xl border border-white/10 bg-surface p-5 transition-colors hover:border-gold/30">
          <Mail className="h-5 w-5 text-gold" />
          <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted">Email</p>
          <p className="mt-1 break-all text-sm text-foreground">{settings?.email ?? site.email}</p>
        </a>
        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <Clock className="h-5 w-5 text-gold" />
          <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted">Hours</p>
          <p className="mt-1 text-sm text-foreground">{settings?.openingHours ?? "Mon–Sun · 10:00–19:30"}</p>
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_0.9fr]">
        <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8">
          <h2 className="font-serif text-2xl">Send an enquiry</h2>
          <div className="mt-5 grid gap-4">
            <Input name="name" label="Your name" autoComplete="name" required minLength={2} />
            <Input name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required />
            <Input name="email" label="Email (optional)" type="email" autoComplete="email" />
            <Textarea name="message" label="How can we help?" required minLength={10} rows={5} />
          </div>
          <Button type="submit" className="mt-5 w-full" disabled={submitting}>
            {submitting ? "Sending…" : "Send enquiry"}
          </Button>
        </form>

        <div className="space-y-5">
          {showrooms.map((showroom) => (
            <div key={showroom.id} className="rounded-2xl border border-white/10 bg-surface p-6">
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-gold">
                <MapPin className="h-3.5 w-3.5" />
                {showroom.city}
              </p>
              <h3 className="mt-2 font-serif text-xl">{showroom.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {showroom.addressLine1}
                {showroom.addressLine2 ? `, ${showroom.addressLine2}` : ""}
                <br />
                {showroom.city}, {showroom.state} {showroom.pincode}
              </p>
              <p className="mt-2 text-sm text-muted">{showroom.openingHours}</p>
              {showroom.mapUrl ? (
                <a href={showroom.mapUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-gold hover:underline">
                  Open in maps
                </a>
              ) : null}
            </div>
          ))}
          <p>
            <Link to="/showrooms" className="text-sm text-gold hover:underline">
              All showrooms, maps and directions
            </Link>
          </p>
        </div>
      </div>

      {faqs.length > 0 ? (
        <section className="mt-14">
          <h2 className="font-serif text-3xl">Common questions</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.id} className="rounded-xl border border-white/10 bg-surface p-5">
                <summary className="cursor-pointer text-sm font-medium text-foreground">
                  {faq.question}
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
