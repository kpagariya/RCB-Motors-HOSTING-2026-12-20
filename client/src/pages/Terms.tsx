import { Link } from "react-router-dom";
import { usePageSeo } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { LegalSection, LegalShell } from "./Legal";

export function Terms() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/terms", {
    title: "Terms of Use | RCB Motors",
    description: "The terms that apply to browsing, test drives and valuations at RCB Motors."
  });

  return (
    <LegalShell
      eyebrow="Terms"
      title="Terms of use"
      intro="These terms cover your use of the RCB Motors website: browsing the collection, comparing cars, booking a test drive, requesting a valuation and asking about finance. Last updated 14 December 2026."
    >
      <LegalSection heading="Cars, specifications and prices">
        <p>
          Every car in the collection is described from its own documentation and inspection.
          Specifications, kilometre readings, owner counts and service-package details are given
          in good faith from those records, but a car can always hold a surprise a listing
          cannot. That is why we invite you to view and test-drive before you buy, and why the
          written agreement at purchase — not this website — is the final record of what is
          included.
        </p>
        <p>
          Prices are in Indian rupees and are the listed price of the car as shown. Availability
          changes as cars are reserved and sold; &ldquo;Available&rdquo;, &ldquo;Reserved&rdquo;,
          &ldquo;Coming Soon&rdquo; and &ldquo;Sold&rdquo; reflect the position when the page was
          loaded. Confirm availability with the showroom team before travelling.
        </p>
      </LegalSection>

      <LegalSection heading="Test drives">
        <p>
          A test-drive request is a request, not a booking: we confirm the date, time and
          location by phone before treating it as arranged. You must hold a valid driving
          licence appropriate to the car. For a home visit, the car is brought to the address
          you provide; we may need to limit this to areas our showrooms normally cover, and we
          will say so when we confirm.
        </p>
      </LegalSection>

      <LegalSection heading="Finance figures">
        <p>
          The EMI calculator and budget tools on this site produce indicative figures using the
          standard amortisation formula. They are not an offer of credit and do not bind any
          lender. The final amount, rate, tenure and approval are decided by the lender on your
          application. Nothing is submitted to a lender without your go-ahead.
        </p>
      </LegalSection>

      <LegalSection heading="Selling your car to us">
        <p>
          A sell-your-car request produces an indicative range only. No price is guaranteed, and
          no sale exists, until we have inspected the car and both sides agree a figure in
          writing, after which we handle the transfer paperwork as described on the sell page.
          Photographs you upload are used solely to assess the car you are offering.
        </p>
      </LegalSection>

      <LegalSection heading="Browsing tools">
        <p>
          The wishlist and compare features store your selections in your own browser. They are
          a convenience for shortlisting; saving a car does not reserve it, and cars remain
          available to other buyers until a reservation is agreed with the showroom.
        </p>
      </LegalSection>

      <LegalSection heading="Content and the RCB Motors name">
        <p>
          The RCB Motors name, logos and the text and photographs on this site belong to RCB
          Motors. You may share links to pages for personal, non-commercial use. Please do not
          copy our photographs or listings into your own advertising.
        </p>
      </LegalSection>

      <LegalSection heading="Liability and law">
        <p>
          We work to keep listings accurate and the site available, but we cannot promise that
          every page will always be complete or error-free. Nothing in these terms limits
          liability that cannot be limited under Indian law. These terms are governed by the
          laws of India; questions about them can be raised through the{" "}
          <Link to="/contact" className="text-gold hover:underline">contact page</Link>.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
