import { useSettings } from "../features/public/api";
import { usePageSeo } from "../features/public/api";
import { site } from "../lib/site";
import { usePageSeoEntry } from "../lib/documentMeta";
import { LegalSection, LegalShell } from "./Legal";

export function Privacy() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/privacy", {
    title: "Privacy Policy | RCB Motors",
    description: "How RCB Motors handles the details you share through our forms."
  });

  const settings = useSettings();
  const email = settings.data?.dealership.email ?? site.email;
  const phone = settings.data?.dealership.phone ?? site.phone;

  return (
    <LegalShell
      eyebrow="Privacy"
      title="Privacy policy"
      intro="RCB Motors sells cars and answers enquiries about them. This policy explains, in plain terms, what information our website collects, why, and the choices you have. Last updated 14 December 2026."
    >
      <LegalSection heading="What we collect">
        <p>
          When you use a form on this site — an enquiry, a test-drive booking, a sell-your-car
          request, a finance enquiry or a notify request — we ask for your name, mobile number
          and, where relevant, your email address and message. A test-drive booking also records
          the car, date, time slot and whether you prefer a showroom or a home visit. A
          sell-your-car request records details of your car (make, model, year, kilometres,
          owners, city and an expected price) and any photographs you choose to upload.
        </p>
        <p>
          Your wishlist and compare shortlist are different: they are stored only in your
          browser on this device and are never sent to us.
        </p>
      </LegalSection>

      <LegalSection heading="How we use it">
        <p>
          We use these details for one purpose: to respond to you about the car or service you
          contacted us about — arranging a viewing or test drive, valuing your car, discussing
          finance, or letting you know when a coming-soon car is ready. Finance enquiries are
          passed to a lender only with your go-ahead.
        </p>
        <p>
          We do not sell personal information, and we do not use it for unrelated marketing. If
          you asked to be notified about a car, we will use your email or phone for that specific
          update.
        </p>
      </LegalSection>

      <LegalSection heading="Cookies and device storage">
        <p>
          This public site does not run advertising or third-party analytics cookies. Two things
          are stored locally on your device: your wishlist and compare list (kept in browser
          storage so they survive navigation), and, for staff only, a secure session cookie that
          keeps the admin panel signed in. The admin cookie expires after 12 hours.
        </p>
        <p>
          Showroom pages embed a Google Map. Loading that map shares your IP address and basic
          request details with Google, as with any embedded map. The “Get directions” and
          “Open in maps” links open Google Maps in a new tab.
        </p>
      </LegalSection>

      <LegalSection heading="Who sees your information">
        <p>
          Form submissions appear in our internal admin panel, visible to signed-in RCB Motors
          staff who handle enquiries. Photographs you upload with a sell request are stored on
          our server so the valuations team can see them. Beyond that, information is shared
          only where the service requires it — for example, with a lender for a finance
          application you have approved, or as required by law.
        </p>
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <p>
          Enquiries, bookings and sell requests are kept while they are being handled and for a
          reasonable period afterwards, so we can follow up and keep a record of our dealings.
          Notify requests are kept until the car is ready and you have been contacted, or until
          you ask us to remove them.
        </p>
      </LegalSection>

      <LegalSection heading="Your rights and contact">
        <p>
          You may ask us to correct, export or delete the personal information we hold about you,
          and you may withdraw consent for follow-up contact at any time. Write to{" "}
          <a href={`mailto:${email}`} className="text-gold hover:underline">{email}</a> or call{" "}
          {phone} and we will respond.
        </p>
      </LegalSection>

      <LegalSection heading="Security">
        <p>
          Forms are validated on the server, rate-limited, and submitted over the site&apos;s
          protected connection. Uploaded photographs are re-encoded by the server before storage.
          Admin access requires individual staff accounts; passwords are stored hashed, never in
          plain text.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
