import { zodResolver } from "@hookform/resolvers/zod";
import { Check, FileText, IndianRupee, Phone, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { sellLeadCreateSchema, type SellLeadCreateInput } from "@rcbmotors/shared";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { SuccessCheck } from "../components/ui/SuccessCheck";
import { Textarea } from "../components/ui/Textarea";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { apiUpload } from "../lib/api";
import { indianDateTimeParts } from "../lib/format";
import { fieldErrorsFrom } from "../lib/errors";
import { usePageSeoEntry } from "../lib/documentMeta";
import { usePageSeo } from "../features/public/api";
import { site, whatsappHref } from "../lib/site";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const steps = [
  {
    title: "Send the details",
    body: "Share the make, model, year, kilometres and a few photographs. We reply with an indicative range, not a guaranteed number."
  },
  {
    title: "We inspect",
    body: "A physical inspection confirms condition, history and paperwork. Anything that affects value is explained before an offer is made."
  },
  {
    title: "Agree and transfer",
    body: "If the figure works for you, we handle the transfer paperwork and payment. There is no obligation to accept."
  }
];

const documents = [
  "Registration certificate (RC)",
  "Insurance policy",
  "Service history and invoices",
  "Both keys and any remotes",
  "Loan closure or NOC, if applicable",
  "Valid pollution certificate"
];

interface PhotoPreview {
  file: File;
  url: string;
}

type SellFormValues = Omit<SellLeadCreateInput, "photos">;

export function SellYourCar() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/sell-your-car", {
    title: "Sell Your Car | RCB Motors",
    description: "Sell or part-exchange your luxury car with RCB Motors."
  });

  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<SellFormValues>({
    resolver: zodResolver(sellLeadCreateSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      make: "",
      model: "",
      year: Number(indianDateTimeParts(new Date()).year),
      kmsDriven: 0,
      ownerCount: 1,
      expectedPrice: undefined,
      city: "",
      message: ""
    }
  });

  const addPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const incoming = [...files];
    if (photos.length + incoming.length > MAX_PHOTOS) {
      toast.error(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const accepted: PhotoPreview[] = [];
    for (const file of incoming) {
      if (!ACCEPTED_PHOTO_TYPES.has(file.type)) {
        toast.error(`${file.name} is not a JPG, PNG or WebP image.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        toast.error(`${file.name} is larger than 5 MB.`);
        continue;
      }
      accepted.push({ file, url: URL.createObjectURL(file) });
    }
    if (accepted.length > 0) setPhotos((current) => [...current, ...accepted]);
  };

  const removePhoto = (index: number) => {
    setPhotos((current) => {
      const removed = current[index];
      if (removed) URL.revokeObjectURL(removed.url);
      return current.filter((_, i) => i !== index);
    });
  };

  const onSubmit = handleSubmit(async (values) => {
    const formData = new FormData();
    formData.append("name", values.name);
    formData.append("phone", values.phone);
    if (values.email) formData.append("email", values.email);
    formData.append("make", values.make);
    formData.append("model", values.model);
    formData.append("year", String(values.year));
    formData.append("kmsDriven", String(values.kmsDriven));
    formData.append("ownerCount", String(values.ownerCount));
    if (values.expectedPrice !== undefined && values.expectedPrice !== null) {
      formData.append("expectedPrice", String(values.expectedPrice));
    }
    formData.append("city", values.city);
    if (values.message) formData.append("message", values.message);
    for (const photo of photos) formData.append("photos", photo.file);

    setProgress(0);
    try {
      await apiUpload("/leads/sell-requests", formData, createdParser, {
        onProgress: (percent) => setProgress(percent)
      });
      for (const photo of photos) URL.revokeObjectURL(photo.url);
      setPhotos([]);
      reset();
      setSubmitted(true);
      toast.success("Thank you. Our team will review the details and call you.");
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in values) {
          setError(field as keyof SellFormValues, { message });
        }
      }
      toast.error(error instanceof Error ? error.message : "The request could not be sent.");
    } finally {
      setProgress(null);
    }
  });

  const numberAs = (value: string) => (value === "" ? undefined : Number(value));

  return (
    <div>
      {/* Hero — the bundled key-fob photograph (16:9) covers the whole banner
          with object-cover so it is never stretched. It is anchored right of
          centre, keeping the fob and pouch clear of the copy, and a left
          scrim keeps the headline legible without masking the spotlight.
          The gold gradient sits behind the photo so it still covers the
          hero if the image fails to load. */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(70rem_36rem_at_65%_20%,rgb(var(--gold)/0.16),transparent_55%),linear-gradient(180deg,#141416_0%,#0A0A0B_100%)]"
        />
        <img
          src="/img/sell-your-car-hero.webp"
          alt="Luxury car key fob and RCB Motors leather key pouch on polished black marble under a warm gold spotlight"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 h-full w-full object-cover object-[68%_center] sm:object-[62%_center] lg:origin-left lg:translate-x-[3%] lg:scale-[1.32]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,11,0.82)_0%,rgba(10,10,11,0.48)_36%,rgba(10,10,11,0.15)_56%,transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-[#0A0A0B]/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/80 via-transparent to-transparent lg:hidden"
        />
        {/* The hero backdrop is dark in both themes, so its text stays on the
            dark-mode palette instead of following the light-mode foreground,
            which would be near-black on black. */}
        <div className="container-shell relative py-16 text-[#F3F0E9] [text-shadow:0_2px_10px_rgb(0_0_0/0.95),0_4px_36px_rgb(0_0_0/0.85)] sm:py-24 lg:py-28">
          <p className="eyebrow eyebrow-flanked">Sell your car</p>
          <h1 className="mt-4 max-w-3xl font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] font-semibold leading-[0.98] lg:max-w-[36rem] lg:text-[3.75rem]">
            A fair figure,{" "}
            <span className="italic text-gold [filter:drop-shadow(0_2px_10px_rgb(0_0_0/0.6))]">
              plainly explained.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-[#F5F0E2] lg:max-w-md">
            We buy selected pre-owned luxury cars directly and take part-exchanges against
            stock. Tell us about yours and we will tell you what it is worth — and why.
          </p>
        </div>
      </section>

      <div className="container-shell py-8 sm:py-10">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        {submitted ? (
          <div
            role="status"
            className="animate-in rounded-2xl border border-gold/30 bg-surface p-8 text-center fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
          >
            <SuccessCheck className="mx-auto h-10 w-10" />
            <p className="mt-3 font-serif text-2xl">Request received</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              Thank you. Our team will review the details and photographs, then call you with an
              indicative range before arranging an inspection.
            </p>
            <Button variant="secondary" className="mt-5" onClick={() => setSubmitted(false)}>
              Send another car
            </Button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            noValidate
            className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8"
          >
            <h2 className="font-serif text-2xl">Your car</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Input label="Make" placeholder="e.g. BMW" error={errors.make?.message} {...register("make")} />
              <Input label="Model" placeholder="Model and variant" error={errors.model?.message} {...register("model")} />
              <Input
                label="Year"
                type="number"
                min={1990}
                max={Number(indianDateTimeParts(new Date()).year) + 1}
                error={errors.year?.message}
                {...register("year", { valueAsNumber: true })}
              />
              <Input
                label="Kilometres driven"
                type="number"
                min={0}
                error={errors.kmsDriven?.message}
                {...register("kmsDriven", { valueAsNumber: true })}
              />
              <Select label="Owner" error={errors.ownerCount?.message} {...register("ownerCount", { valueAsNumber: true })}>
                <option value={1}>1st owner</option>
                <option value={2}>2nd owner</option>
                <option value={3}>3rd owner or more</option>
              </Select>
              <Input
                label="Expected price (optional, ₹)"
                type="number"
                min={0}
                error={errors.expectedPrice?.message}
                {...register("expectedPrice", { setValueAs: numberAs })}
              />
              <Input label="City where the car is" placeholder="e.g. New Delhi" error={errors.city?.message} {...register("city")} />
            </div>

            <h2 className="mt-8 font-serif text-2xl">Your details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
              <Input
                label="Email (optional)"
                type="email"
                autoComplete="email"
                error={errors.email?.message}
                wrapperClassName="sm:col-span-2"
                {...register("email")}
              />
              <Textarea
                id="sell-message"
                label="Anything we should know (optional)"
                rows={3}
                placeholder="Owners so far, service history, known issues"
                error={errors.message?.message}
                wrapperClassName="sm:col-span-2"
                {...register("message")}
              />
            </div>

            <div className="mt-6">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted" id="sell-photos-label">
                Photos of your car (optional, up to {MAX_PHOTOS})
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                aria-labelledby="sell-photos-label"
                onChange={(event) => {
                  addPhotos(event.target.files);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-surface-raised/60 px-4 py-4 text-sm text-muted transition-colors hover:border-gold/40 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <Upload aria-hidden="true" className="h-4 w-4" />
                Add photos — JPG, PNG or WebP, up to 5 MB each
              </button>
              {photos.length > 0 ? (
                <ul className="mt-3 grid grid-cols-3 gap-2" aria-label="Selected photos">
                  {photos.map((photo, index) => (
                    <li key={photo.url} className="relative overflow-hidden rounded-lg border border-white/10">
                      <img src={photo.url} alt={`Photo ${index + 1} of your car`} className="aspect-[4/3] w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        aria-label={`Remove photo ${index + 1}`}
                        className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                      >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-2 text-xs text-muted">
                Exterior angles and the odometer help us give a sharper indicative range.
              </p>
            </div>

            <Button type="submit" className="mt-6 w-full" disabled={isSubmitting}>
              {isSubmitting
                ? progress !== null
                  ? `Sending… ${progress}%`
                  : "Sending…"
                : "Request a valuation"}
            </Button>
            {progress !== null ? (
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label="Upload progress"
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
              >
                <div className="h-full w-full origin-left rounded-full bg-gold transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})` }} />
              </div>
            ) : null}
            <p className="mt-3 text-xs text-muted">
              Indicative only. The final figure follows a physical inspection.
            </p>
          </form>
        )}

        <div>
          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="font-serif text-2xl">What happens next</h2>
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
              Have these ready
            </h2>
            <ul className="mt-4 space-y-2">
              {documents.map((document) => (
                <li key={document} className="flex items-start gap-2 text-sm text-muted">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {document}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <a href={site.phoneHref} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-sm text-foreground hover:border-gold/40">
              <Phone className="h-4 w-4 text-gold" />
              {site.phone}
            </a>
            <a href={whatsappHref("Hello RCB Motors, I would like a valuation for my car.")} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-gold/40 px-4 py-2.5 text-sm text-gold hover:bg-gold/10">
              <WhatsAppIcon className="h-4 w-4" />
              WhatsApp us
            </a>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted">
            <IndianRupee className="h-3.5 w-3.5 text-gold" />
            No fees for a valuation, and no obligation to sell.
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}
