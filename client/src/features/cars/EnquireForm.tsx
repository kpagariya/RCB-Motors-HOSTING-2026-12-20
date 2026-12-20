import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  enquiryCreateSchema,
  PREFERRED_CONTACT_TIMES,
  type EnquiryCreateInput
} from "@rcbmotors/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { SuccessCheck } from "../../components/ui/SuccessCheck";
import { Textarea } from "../../components/ui/Textarea";
import { apiPost } from "../../lib/api";
import { fieldErrorsFrom } from "../../lib/errors";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

interface EnquireFormProps {
  car: { id: string; title: string; stockId: string };
  reserved?: boolean;
}

/**
 * Enquiry form for one car. Validated client-side with the shared
 * `enquiryCreateSchema` (the server validates with the same schema),
 * rate-limited server-side, and protected by a honeypot field.
 */
export function EnquireForm({ car, reserved = false }: EnquireFormProps) {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<EnquiryCreateInput>({
    resolver: zodResolver(enquiryCreateSchema),
    defaultValues: {
      carId: car.id,
      name: "",
      phone: "",
      email: "",
      message: `I would like to know more about the ${car.title} (${car.stockId}).`,
      source: "CAR_DETAIL",
      preferredContactTime: undefined,
      website: ""
    }
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await apiPost("/leads/enquiries", values, createdParser);
      reset({
        carId: car.id,
        name: "",
        phone: "",
        email: "",
        message: `I would like to know more about the ${car.title} (${car.stockId}).`,
        source: "CAR_DETAIL",
        preferredContactTime: undefined,
        website: ""
      });
      toast.success("Thank you. The team will be in touch shortly.");
      // Show the animated success state in place of the form.
      setSubmitted(true);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field as keyof EnquiryCreateInput, { message });
      }
      toast.error(error instanceof Error ? error.message : "The enquiry could not be sent.");
    }
  });

  if (submitted) {
    return (
      <div
        role="status"
        className="mt-6 animate-in rounded-xl border border-gold/30 bg-gold/10 p-5 text-center fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
      >
        <SuccessCheck className="mx-auto h-10 w-10" />
        <p className="mt-3 font-medium text-foreground">Enquiry received</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Thank you. Your enquiry about the {car.title} has been received and the team will be
          in touch shortly.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => setSubmitted(false)}>
          Send another enquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-3" noValidate>
      <p className="text-sm font-medium text-foreground">
        {reserved ? "Enquire about this reservation" : "Enquire about this car"}
      </p>

      <div>
        <label
          htmlFor="enquire-car"
          className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted"
        >
          Interested car
        </label>
        <input
          id="enquire-car"
          readOnly
          value={`${car.title} · ${car.stockId}`}
          className="mt-2 h-11 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 text-sm text-muted"
        />
      </div>

      <Input
        label="Your name"
        autoComplete="name"
        placeholder="Your name"
        error={errors.name?.message}
        {...register("name")}
      />
      <Input
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="10-digit mobile number"
        hint="For example 95555 55632"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <Input
        label="Email (optional)"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register("email")}
      />

      <Textarea
        id="enquire-message"
        label="Message"
        rows={3}
        error={errors.message?.message}
        {...register("message")}
      />

      <Select label="Preferred contact time (optional)" {...register("preferredContactTime")}>
        <option value="">Any time</option>
        {PREFERRED_CONTACT_TIMES.map((time) => (
          <option key={time} value={time}>
            {time}
          </option>
        ))}
      </Select>

      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            {...register("website")}
          />
        </label>
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        <Send aria-hidden="true" className="h-4 w-4" />
        {isSubmitting ? "Sending…" : "Send enquiry"}
      </Button>
      <p className="text-xs leading-relaxed text-muted">
        We use your details only to respond about this car.
      </p>
    </form>
  );
}
