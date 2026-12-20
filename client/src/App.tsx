import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Suspense, lazy } from "react";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { PublicLayout } from "./components/layout/PublicLayout";
import { ThemeProvider } from "./components/theme/ThemeProvider";
import { useTheme } from "./components/theme/useTheme";
import { Skeleton } from "./components/ui/Skeleton";
import { AuthProvider } from "./features/auth/AuthProvider";
import { CompareProvider } from "./features/compare/CompareProvider";
import { WishlistProvider } from "./features/wishlist/wishlist";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { RequireRole } from "./features/auth/RequireRole";

// Route-level code splitting: every page (admin included) loads on demand,
// so the initial bundle is just the shell, providers and Home's chunk.
const Home = lazy(() => import("./pages/Home").then((m) => ({ default: m.Home })));
const Collection = lazy(() =>
  import("./pages/Collection").then((m) => ({ default: m.Collection }))
);
const CarDetail = lazy(() =>
  import("./pages/CarDetail").then((m) => ({ default: m.CarDetail }))
);
const SellYourCar = lazy(() =>
  import("./pages/SellYourCar").then((m) => ({ default: m.SellYourCar }))
);
const BespokeSourcing = lazy(() =>
  import("./pages/BespokeSourcing").then((m) => ({ default: m.BespokeSourcing }))
);
const About = lazy(() => import("./pages/About").then((m) => ({ default: m.About })));
const OurFounders = lazy(() =>
  import("./pages/OurFounders").then((m) => ({ default: m.OurFounders }))
);
const Clients = lazy(() => import("./pages/Clients").then((m) => ({ default: m.Clients })));
const Contact = lazy(() => import("./pages/Contact").then((m) => ({ default: m.Contact })));
const Compare = lazy(() => import("./pages/Compare").then((m) => ({ default: m.Compare })));
const Wishlist = lazy(() =>
  import("./pages/Wishlist").then((m) => ({ default: m.Wishlist }))
);
const Finance = lazy(() => import("./pages/Finance").then((m) => ({ default: m.Finance })));
const BookTestDrive = lazy(() =>
  import("./pages/BookTestDrive").then((m) => ({ default: m.BookTestDrive }))
);
const ComingSoon = lazy(() =>
  import("./pages/ComingSoon").then((m) => ({ default: m.ComingSoon }))
);
const SoldCars = lazy(() =>
  import("./pages/SoldCars").then((m) => ({ default: m.SoldCars }))
);
const Showrooms = lazy(() =>
  import("./pages/Showrooms").then((m) => ({ default: m.Showrooms }))
);
const Faq = lazy(() => import("./pages/Faq").then((m) => ({ default: m.Faq })));
const Blog = lazy(() => import("./pages/Blog").then((m) => ({ default: m.Blog })));
const BlogPost = lazy(() =>
  import("./pages/BlogPost").then((m) => ({ default: m.BlogPost }))
);
const Privacy = lazy(() => import("./pages/Privacy").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Terms").then((m) => ({ default: m.Terms })));
const NotFound = lazy(() =>
  import("./pages/NotFound").then((m) => ({ default: m.NotFound }))
);
const AdminLayout = lazy(() =>
  import("./components/admin/AdminLayout").then((m) => ({ default: m.AdminLayout }))
);
const AdminLogin = lazy(() =>
  import("./pages/admin/AdminLogin").then((m) => ({ default: m.AdminLogin }))
);
const AdminDashboard = lazy(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const AdminInventory = lazy(() =>
  import("./pages/admin/AdminInventory").then((m) => ({ default: m.AdminInventory }))
);
const AdminCarForm = lazy(() =>
  import("./pages/admin/AdminCarForm").then((m) => ({ default: m.AdminCarForm }))
);
const AdminLeads = lazy(() =>
  import("./pages/admin/AdminLeads").then((m) => ({ default: m.AdminLeads }))
);
const AdminContent = lazy(() =>
  import("./pages/admin/AdminContent").then((m) => ({ default: m.AdminContent }))
);
const AdminSeo = lazy(() =>
  import("./pages/admin/AdminSeo").then((m) => ({ default: m.AdminSeo }))
);
const AdminSettings = lazy(() =>
  import("./pages/admin/AdminSettings").then((m) => ({ default: m.AdminSettings }))
);
const AdminUsers = lazy(() =>
  import("./pages/admin/AdminUsers").then((m) => ({ default: m.AdminUsers }))
);
const AdminFounders = lazy(() =>
  import("./pages/admin/AdminFounders").then((m) => ({ default: m.AdminFounders }))
);
const AdminClients = lazy(() =>
  import("./pages/admin/AdminClients").then((m) => ({ default: m.AdminClients }))
);
const AdminReviews = lazy(() =>
  import("./pages/admin/AdminReviews").then((m) => ({ default: m.AdminReviews }))
);
const AdminAbout = lazy(() =>
  import("./pages/admin/AdminAbout").then((m) => ({ default: m.AdminAbout }))
);
const AdminAudit = lazy(() =>
  import("./pages/admin/AdminAudit").then((m) => ({ default: m.AdminAudit }))
);
const AdminNotFound = lazy(() =>
  import("./pages/admin/AdminNotFound").then((m) => ({ default: m.AdminNotFound }))
);

/** Shown only while a route chunk loads; keeps layout stable (no spinner-only page). */
function PageFallback() {
  return (
    <div className="container-shell py-14" aria-busy="true">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="mt-4 h-12 w-2/3 max-w-xl" />
      <Skeleton className="mt-3 h-5 w-1/2 max-w-md" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="aspect-[4/3] w-full rounded-2xl" />
        ))}
      </div>
      <p className="sr-only">Loading page…</p>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      retry: 1,
      // Admin edits invalidate ["public"], and public queries refetch on mount
      // and window focus so updates appear immediately across tabs.
      refetchOnWindowFocus: true,
      refetchOnMount: true
    }
  }
});

// Cross-tab sync: when an admin tab invalidates ["public"], notify any other
// open public tabs so they refetch immediately even before window focus.
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  const channel = new BroadcastChannel("rcb-public-sync");
  let receivingSync = false;
  channel.addEventListener("message", (event) => {
    if (event.data === "invalidate-public") {
      receivingSync = true;
      void queryClient.invalidateQueries({ queryKey: ["public"] }).finally(() => {
        receivingSync = false;
      });
    }
  });
  queryClient.getQueryCache().subscribe((event) => {
    if (
      !receivingSync &&
      event.type === "updated" &&
      event.action.type === "invalidate" &&
      Array.isArray(event.query.queryKey) &&
      event.query.queryKey[0] === "public"
    ) {
      channel.postMessage("invalidate-public");
    }
  });
}

/** Legacy `/cars` URLs keep working and land on the canonical collection. */
function CarsRedirect() {
  const location = useLocation();
  return <Navigate to={`/collection${location.search}`} replace />;
}

function CarSlugRedirect() {
  const { slug } = useParams();
  const location = useLocation();
  return <Navigate to={`/collection/${slug ?? ""}${location.search}`} replace />;
}

// Sonner loads async: toasts are post-interaction UI and should not block
// first paint or inflate the entry chunk's parse/execute time.
const SonnerToaster = lazy(() =>
  import("sonner").then((m) => ({ default: m.Toaster }))
);

function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Suspense fallback={null}>
      <SonnerToaster
      theme={theme}
      position="bottom-right"
      closeButton
      toastOptions={{
        style: {
          background: "rgb(var(--surface))",
          color: "rgb(var(--fg))",
          border: "1px solid rgb(var(--gold) / 0.35)",
          borderLeft: "3px solid rgb(var(--gold))"
        }
      }}
      />
    </Suspense>
  );
}

export function App() {
  return (
    // reducedMotion="user": Framer drops transform/layout animation for
    // prefers-reduced-motion users everywhere, keeping only quick opacity.
    <MotionConfig reducedMotion="user">
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <WishlistProvider>
          <CompareProvider>
          <HelmetProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/collection" element={<Collection />} />
                <Route path="/collection/:slug" element={<CarDetail />} />
                <Route path="/sell-your-car" element={<SellYourCar />} />
                <Route path="/bespoke-sourcing" element={<BespokeSourcing />} />
                <Route path="/our-standard" element={<Navigate to="/about#promise" replace />} />
                <Route path="/about" element={<About />} />
                <Route path="/our-founders" element={<OurFounders />} />
                <Route path="/our-team" element={<Navigate to="/our-founders" replace />} />
                <Route path="/clients" element={<Clients />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/compare" element={<Compare />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/book-test-drive" element={<BookTestDrive />} />
                <Route path="/coming-soon" element={<ComingSoon />} />
                <Route path="/sold-cars" element={<SoldCars />} />
                <Route path="/showrooms" element={<Showrooms />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/inventory" element={<Navigate to="/collection" replace />} />
                <Route path="/cars" element={<CarsRedirect />} />
                <Route path="/cars/:slug" element={<CarSlugRedirect />} />
                <Route path="*" element={<NotFound />} />
              </Route>

              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route
                  path="inventory"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminInventory />
                    </RequireRole>
                  }
                />
                <Route
                  path="inventory/new"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminCarForm mode="create" />
                    </RequireRole>
                  }
                />
                <Route
                  path="inventory/:id/edit"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminCarForm mode="edit" />
                    </RequireRole>
                  }
                />
                <Route path="leads" element={<AdminLeads />} />
                <Route path="test-drives" element={<AdminLeads />} />
                <Route path="sell-requests" element={<AdminLeads />} />
                <Route
                  path="content"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminContent />
                    </RequireRole>
                  }
                />
                <Route
                  path="seo"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminSeo />
                    </RequireRole>
                  }
                />
                <Route
                  path="founders"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminFounders />
                    </RequireRole>
                  }
                />
                <Route
                  path="clients"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminClients />
                    </RequireRole>
                  }
                />
                <Route
                  path="reviews"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminReviews />
                    </RequireRole>
                  }
                />
                <Route
                  path="about"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminAbout />
                    </RequireRole>
                  }
                />
                <Route path="settings" element={<AdminSettings />} />
                <Route
                  path="audit-log"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminAudit />
                    </RequireRole>
                  }
                />
                <Route
                  path="users"
                  element={
                    <RequireRole roles={["OWNER"]}>
                      <AdminUsers />
                    </RequireRole>
                  }
                />
                <Route path="*" element={<AdminNotFound />} />
              </Route>
            </Routes>
            </Suspense>
            <ThemedToaster />
          </BrowserRouter>
          </HelmetProvider>
          </CompareProvider>
          </WishlistProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
    </MotionConfig>
  );
}
