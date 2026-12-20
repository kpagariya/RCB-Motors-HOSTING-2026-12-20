import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import type { UserRole } from "@rcbmotors/shared";
import { useAuth } from "../../features/auth/useAuth";
import { buttonVariants } from "../../components/ui/button-variants";

export function RequireRole({
  roles,
  children
}: {
  roles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();

  if (user && roles.includes(user.role)) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto max-w-xl py-10">
      <div className="rounded-2xl border border-line/12 bg-surface/60 p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
          <ShieldAlert aria-hidden="true" className="h-6 w-6" />
        </span>
        <h1 className="mt-6 font-serif text-3xl">Admin access only</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your account does not have permission to open this area. Sign in with an admin account
          to continue.
        </p>
        <Link to="/admin" className={`${buttonVariants({ variant: "secondary" })} mt-6`}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
