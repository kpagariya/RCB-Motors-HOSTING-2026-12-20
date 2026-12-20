import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";

type LogoVariant = "auto" | "dark";

// Intrinsic size of the exported lockup (transparent PNG in /brand).
const LOGO_WIDTH = 1500;
const LOGO_HEIGHT = 529;

function srcFor(variant: "dark" | "light"): string {
  return variant === "dark" ? "/brand/logo-on-dark.png" : "/brand/logo-on-light.png";
}

/**
 * Theme-aware brand lockup. Both assets are rendered and swapped with CSS so
 * there is no flash of the wrong logo on first paint. Sizes are explicit to
 * prevent layout shift.
 */
export function Logo({
  className,
  onNavigate,
  variant = "auto",
  heightClass = "h-9"
}: {
  className?: string;
  onNavigate?: () => void;
  variant?: LogoVariant;
  heightClass?: string;
}) {
  return (
    <Link
      to="/"
      onClick={onNavigate}
      aria-label="RCB Motors — home"
      className={cn("group inline-flex shrink-0 items-center", className)}
    >
      {variant === "dark" ? (
        <img
          src={srcFor("dark")}
          alt="RCB Motors"
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          className={cn(heightClass, "w-auto shrink-0")}
        />
      ) : (
        <>
          <img
            src={srcFor("light")}
            alt="RCB Motors"
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            className={cn(heightClass, "w-auto shrink-0 dark:hidden")}
          />
          <img
            src={srcFor("dark")}
            alt="RCB Motors"
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            className={cn(heightClass, "hidden w-auto shrink-0 dark:block")}
          />
        </>
      )}
    </Link>
  );
}
