import { useEffect, useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import type { LoginInput } from "@rcbmotors/shared";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../features/auth/useAuth";
import { GoldRibbon } from "../../components/public/GoldRibbon";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

const highlights = [
  "Stock, pricing and purchase data in one place",
  "Leads, follow-ups and test drives without spreadsheets",
  "Content, SEO and team access under one roof"
];

export function AdminLogin() {
  const { user, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = "RCB Motors Admin";
    return () => {
      document.title = previous;
    };
  }, []);

  if (user) {
    return <Navigate to="/admin" replace />;
  }
  const noIndex = (
    <Helmet>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
  );

  const from = (location.state as { from?: string } | null)?.from;
  const destination =
    from && from.startsWith("/admin") && !from.startsWith("/admin/login") ? from : "/admin";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }

    const input: LoginInput = { username: username.trim(), password };
    setSubmitting(true);
    try {
      await login(input);
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not reach the server. Check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dark relative flex min-h-dvh flex-col overflow-hidden bg-[#0A0A0B] text-[#F3F0E9]">
      {noIndex}
      {/* Soft gold glow + ribbon: always dark here, whatever the site theme. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(212,169,60,0.20),transparent_55%),radial-gradient(circle_at_50%_115%,rgba(212,169,60,0.12),transparent_50%)]"
      />
      <GoldRibbon className="absolute inset-x-0 top-0 h-40 w-full opacity-70" />
      <GoldRibbon className="absolute inset-x-0 bottom-0 h-40 w-full rotate-180 opacity-50" />

      <div className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-[#A6A196] transition-colors hover:text-gold"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to website
        </Link>
        <p className="hidden text-[0.58rem] font-medium uppercase tracking-[0.26em] text-[#A6A196] sm:block">
          Authorised admin only
        </p>
      </div>

      <main className="relative flex flex-1 items-center justify-center px-5 pb-14 pt-4">
        <div className="w-full max-w-md rounded-3xl border border-gold/30 bg-[#111113]/90 p-7 shadow-[0_0_70px_rgb(212_169_60/0.14)] backdrop-blur-xl sm:p-9">
          <div className="flex flex-col items-center text-center">
            <img
              src="/brand/logo-on-dark.png"
              alt="RCB Motors"
              width={1500}
              height={529}
              className="block h-20 w-auto shrink-0 sm:h-24"
            />
            <p className="mt-3 text-center text-[0.6rem] font-medium uppercase leading-none tracking-[0.26em] text-[#A6A196] [text-indent:0.26em]">
              Admin console
            </p>
          </div>

          <p className="eyebrow mt-8">Admin sign in</p>
          <h1 className="mt-2 font-serif text-4xl leading-tight">Welcome back</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#A6A196]">
            Sign in with the account the showroom owner created for you.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
            <Input
              label="Username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="e.g. owner"
              required
            />

            <div className="relative">
              <Input
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#A6A196] transition-[transform,color] duration-200 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="animate-field-in flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/[0.10] px-3.5 py-3 text-sm text-red-300 motion-reduce:animate-none"
              >
                <LockKeyhole aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>

          <ul className="mt-8 space-y-2.5 border-t border-white/10 pt-6">
            {highlights.map((highlight) => (
              <li key={highlight} className="flex items-start gap-3 text-[0.82rem] text-[#D8D4CA]">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                {highlight}
              </li>
            ))}
          </ul>

          <p className="mt-6 text-xs leading-relaxed text-[#A6A196]">
            Forgot your password? Ask the showroom owner to reset it from the Users page. All
            actions are recorded in the audit log.
          </p>
        </div>
      </main>
    </div>
  );
}
