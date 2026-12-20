import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { FloatingWhatsApp } from "./FloatingWhatsApp";
import { Header } from "./Header";
import { Preloader } from "./Preloader";
import { ScrollToHash } from "./ScrollToHash";
import { CompareTray } from "../../features/compare/CompareTray";
import { useLenis } from "../../hooks/useLenis";

export function Layout({ children }: { children: ReactNode }) {
  useLenis();
  return (
    <div className="flex min-h-screen flex-col">
      <Preloader />
      <ScrollToHash />
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-gold px-4 py-2 text-sm font-medium text-[#17130a] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <FloatingWhatsApp />
      <CompareTray />
    </div>
  );
}
