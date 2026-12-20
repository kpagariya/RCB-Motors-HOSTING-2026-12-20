import { zodResolver } from "@hookform/resolvers/zod";
import { Check, FileText, Phone, Send } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { enquiryCreateSchema, type EnquiryCreateInput } from "@rcbmotors/shared";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { SuccessCheck } from "../components/ui/SuccessCheck";
import { Textarea } from "../components/ui/Textarea";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { EmiCalculator } from "../features/cars/EmiCalculator";
import { useCars, useContent, usePageSeo, useSettings } from "../features/public/api";
import { apiPost } from "../lib/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { fieldErrorsFrom } from "../lib/errors";
import { cn } from "../lib/utils";
import { site, whatsappHref } from "../lib/site";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

const steps = [
  {
    title: "Work out your figures",
    body: "Use the calculator to settle on a price, a down payment you are comfortable with, and a tenure whose monthly figure fits. Every number here is indicative."
  },
  {
    title: "Share your details",
    body: "Send the finance enquiry below or call the showroom. We pass the basics to a lender only with your go-ahead, and we tell you what it needs before anything is submitted."
  },
  {
    title: "Lender decision, then paperwork",
    body: "The lender checks income and credit history and sets the final rate and amount. If it approves, the loan paperwork and the car's ownership transfer are prepared together."
  }
];

const documents = [
  "Government photo ID and address proof",
  "Last three months of salary slips or bank statements",
  "Income-tax returns for the last assessment year, if self-employed",
  "The car you are financing, confirmed with our team first"
];

type FinanceFormValues = Omit<EnquiryCreateInput, "carId"> & { carId: string };

function FinanceEnquiryForm() {
  const [submitted, setSubmitted] = useState(false);
  const cars = useCars({ pageSize: 100 });
  const settings = useSettings();
  const whatsappNumber = settings.data?.dealership.whatsapp ?? site.whatsappNumber;
  const phone = settings.data?.dealership.phone ?? site.phone;

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<FinanceFormValues>({
    resolver: zodResolver(enquiryCreateSchema),
    defaultValues: {
      carId: "",
      name: "",
      phone: "",
      email: "",
      message: "I would like to understand finance options for a car from the RCB Motors collection.",
      source: "FINANCE_PAGE",
      preferredContactTime: undefined,
      website: ""
    }
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await apiPost(
        "/leads/enquiries",
        { ...values, carId: values.carId || undefined },
        createdParser
      );
      reset({
        carId: "",
        name: "",
        phone: "",
        email: "",
        message: "I would like to understand finance options for a car from the RCB Motors collection.",
        source: "FINANCE_PAGE",
        preferredContactTime: undefined,
        website: ""
      });
      setSubmitted(true);
      toast.success("Thank you. The team will be in touch about finance options.");
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in values) setError(field as keyof FinanceFormValues, { message });
      }
      toast.error(error instanceof Error ? error.message : "The enquiry could not be sent.");
    }
  });

  if (submitted) {
    return (
      <div
        role="status"
        className="animate-in rounded-xl border border-gold/30 bg-gold/10 p-5 text-center fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
      >
        <SuccessCheck className="mx-auto h-10 w-10" />
        <p className="mt-3 font-medium text-foreground">Finance enquiry received</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Thank you. We will call to talk through the figures before anything goes to a lender.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => setSubmitted(false)}>
          Send another enquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <Select label="Car you have in mind (optional)" {...register("carId")}>
        <option value="">Not decided yet</option>
        {(cars.data?.items ?? []).map((car) => (
          <option key={car.id} value={car.id}>
            {car.title} · {car.stockId}
          </option>
        ))}
      </Select>
      <Input label="Your name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Input
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="10-digit mobile number"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <Input label="Email (optional)" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Textarea
        id="finance-message"
        label="Message"
        rows={3}
        error={errors.message?.message}
        {...register("message")}
      />
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" {...register("website")} />
        </label>
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        <Send aria-hidden="true" className="h-4 w-4" />
        {isSubmitting ? "Sending…" : "Ask about finance"}
      </Button>
      <p className="text-xs leading-relaxed text-muted">
        We use your details only to respond about finance. Nothing is submitted to a lender without
        your go-ahead.
      </p>
      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <a
          href={`tel:${phone.replace(/[^\d+]/g, "")}`}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-sm text-foreground hover:border-gold/40"
        >
          <Phone aria-hidden="true" className="h-4 w-4 text-gold" />
          {phone}
        </a>
        <a
          href={whatsappHref("Hello RCB Motors, I would like to ask about finance for a car.", whatsappNumber)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-gold/40 px-4 py-2.5 text-sm text-gold hover:bg-gold/10"
        >
          <WhatsAppIcon className="h-4 w-4" />
          WhatsApp us
        </a>
      </div>
    </form>
  );
}

export function Finance() {
  const pageSeo = usePageSeo();
  const content = useContent();
  usePageSeoEntry(pageSeo.data, "/finance", {
    title: "Finance Calculator | RCB Motors",
    description: "Work out an indicative monthly EMI before you visit."
  });

  const financeBanner = content.data?.banners.find((banner) => banner.placement === "FINANCE") ?? null;

  const headerBlock = (
    <>
      <p className="eyebrow">Finance</p>
      <h1 className="mt-4 max-w-xl font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Know the monthly figure{" "}
        <span className="font-bold italic text-gold [text-shadow:0_2px_26px_rgb(0_0_0/0.85),0_0_2px_rgb(0_0_0/0.6)]">
          before you visit.
        </span>
      </h1>
      <p
        className={cn(
          "mt-5 max-w-xl text-base leading-relaxed sm:text-lg",
          financeBanner ? "font-medium text-[#E6E1D3]" : "text-muted"
        )}
      >
        Set the car price, your down payment, the interest rate and the tenure. The calculator
        shows the estimated EMI, what the loan actually costs, and how the balance falls over time.
      </p>
    </>
  );

  return (
    <div>
      {financeBanner ? (
        // The banner backdrop is dark in both themes, so the heading text
        // stays on the dark-mode palette (like the About/Home heroes).
        <section className="relative overflow-hidden border-b border-gold/25 bg-[#0A0A0B]">
          <img
            src={financeBanner.imageUrl}
            alt=""
            aria-hidden="true"
            width={1600}
            height={900}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/35"
          />
          <div className="container-shell relative pb-44 pt-16 text-[#F3F0E9] [text-shadow:0_2px_28px_rgb(0_0_0/0.75)] sm:pb-64 sm:pt-20">{headerBlock}</div>
        </section>
      ) : null}

      <div className="container-shell pb-14 pt-8 sm:pt-10">
        {financeBanner ? null : headerBlock}

      <div className="max-w-4xl">
        <EmiCalculator showPriceInput />
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="font-serif text-2xl">How finance works with us</h2>
            <ol className="mt-5 space-y-5">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold/30 text-sm text-gold">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl">
              <FileText className="h-5 w-5 text-gold" />
              Documents a lender usually asks for
            </h2>
            <ul className="mt-4 space-y-2">
              {documents.map((document) => (
                <li key={document} className="flex items-start gap-2 text-sm text-muted">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {document}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              The lender sets the final list. Indicative figures on this page use the standard
              amortisation formula and are not an offer of credit.
            </p>
            <Link to="/faq" className="mt-3 inline-block text-sm text-gold hover:underline">
              Finance questions in the FAQ
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8 lg:sticky lg:top-24 lg:self-start">
          <h2 className="font-serif text-2xl">Talk it through with the team</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Tell us the car and the monthly figure you have in mind. We will come back with the
            practical next step — no obligation.
          </p>
          <div className="mt-5">
            <FinanceEnquiryForm />
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
