import { Helmet } from "react-helmet-async";

/** Renders one JSON-LD structured-data block into <head> via Helmet. */
export function JsonLd({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return null;
  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify(data).replace(/</g, "\\u003c")}
      </script>
    </Helmet>
  );
}
