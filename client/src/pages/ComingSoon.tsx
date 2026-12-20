import { zodResolver } from "@hookform/resolvers/zod";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { notifyCreateSchema, type NotifyCreateInput, type CarPublicListItem } from "@rcbmotors/shared";
import { CarCard } from "../components/public/CarCard";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { CarCardSkeleton } from "../components/ui/Skeleton";
import { SuccessCheck } from "../components/ui/SuccessCheck";
import { Textarea } from "../components/ui/Textarea";
import { useCars, usePageSeo } from "../features/public/api";
import { apiPost } from "../lib/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { fieldErrorsFrom } from "../lib/errors";

const createdParser = {
  parse: (value: unknown) => value as { id: string; success: boolean }
};

function NotifyForm({ car }: { car: CarPublicListItem }) {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<NotifyCreateInput>({
    resolver: zodResolver(notifyCreateSchema),
    defaultValues: {
      carId: car.id,
      name: "",
      email: "",
      phone: "",
      message: `Please let me know when the ${car.title} (${car.stockId}) is ready to view.`
    }
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await apiPost("/leads/notify-requests", values, createdParser);
      setSubmitted(true);
      toast.success("Noted. We will tell you when this car is ready.");
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field as keyof NotifyCreateInput, { message });
      }
      toast.error(error instanceof Error ? error.message : "The request could not be sent.");
    }
  });

  if (submitted) {
    return (
      <div role="status" className="animate-field-in rounded-xl border border-gold/30 bg-gold/10 p-4 text-sm text-foreground motion-reduce:animate-none">
        <p className="flex items-center gap-2 font-medium">
          <SuccessCheck className="h-5 w-5 shrink-0" />
          You are on the list for this car.
        </p>
        <p className="mt-1 text-muted">We will write as soon as it is inspected and ready to view.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-2.5">
      <p className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Bell aria-hidden="true" className="h-4 w-4 text-gold" />
        Notify me when it is ready
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Input label="Your name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Input
          label="Mobile (optional)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />
      </div>
      <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Textarea
        id={`notify-message-${car.id}`}
        label="Message (optional)"
        rows={2}
        error={errors.message?.message}
        {...register("message")}
      />
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Noting it down…" : "Notify me"}
      </Button>
    </form>
  );
}

export function ComingSoon() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/coming-soon", {
    title: "Coming Soon | RCB Motors",
    description: "Cars being prepared for the RCB Motors collection."
  });

  const [params] = useSearchParams();
  const query = useCars({ status: "COMING_SOON", pageSize: 100 });
  const cars = query.data?.items ?? [];
  const focusSlug = params.get("car") ?? "";

  useEffect(() => {
    if (!focusSlug || cars.length === 0) return;
    const target = document.getElementById(`coming-soon-${focusSlug}`);
    if (!target) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [focusSlug, cars.length]);

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="eyebrow">Coming soon</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        On the preparation bench, <span className="italic text-gold">not yet on the floor.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        These cars are being inspected, documented and prepared. Register your interest on any
        one and we will write the moment it is ready to view — usually before it reaches the
        collection page.
      </p>

      {query.isPending ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading coming soon cars" aria-busy="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <CarCardSkeleton key={index} />
          ))}
        </div>
      ) : query.isError ? (
        <div className="animate-fade-in mt-10 rounded-2xl border border-white/10 bg-surface p-8 motion-reduce:animate-none" role="alert">
          <p className="font-serif text-2xl">Coming soon could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">The request failed. Try again in a moment.</p>
          <Button variant="secondary" className="mt-5" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : cars.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="font-serif text-2xl">Nothing on the bench right now.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            New cars arrive regularly. Tell us what you are looking for and we will keep an eye
            out through our sourcing buyers.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-8">
          {cars.map((car) => (
            <article
              key={car.id}
              id={`coming-soon-${car.slug}`}
              className="grid scroll-mt-28 gap-6 rounded-2xl border border-white/10 bg-surface p-5 lg:grid-cols-[1.1fr_0.9fr] lg:p-6"
            >
              <CarCard car={car} />
              <div className="lg:py-2">
                <NotifyForm car={car} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
