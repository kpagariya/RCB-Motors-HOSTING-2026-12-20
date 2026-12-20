import { Outlet } from "react-router-dom";
import { PageTransition } from "../motion/PageTransition";
import { Layout } from "./Layout";

/** Public marketing site shell. The admin console has its own layout. */
export function PublicLayout() {
  return (
    <Layout>
      <PageTransition>
        <Outlet />
      </PageTransition>
    </Layout>
  );
}
