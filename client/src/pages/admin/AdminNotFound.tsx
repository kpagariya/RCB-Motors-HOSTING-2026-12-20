import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { AdminEmptyState } from "../../components/admin/AdminEmptyState";
import { buttonVariants } from "../../components/ui/button-variants";

export function AdminNotFound() {
  return (
    <div className="animate-fade-in py-6 motion-reduce:animate-none">
      <AdminEmptyState
        icon={Compass}
        title="Page not found"
        description="That admin page does not exist. Use the sidebar to choose a workspace section."
      >
        <Link to="/admin" className={buttonVariants({ variant: "secondary" })}>
          Back to dashboard
        </Link>
      </AdminEmptyState>
    </div>
  );
}
