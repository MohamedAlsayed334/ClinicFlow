import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="cf-app-shell">
      <Header />
      <main className="cf-main-content">{children}</main>
      <Footer />
    </div>
  );
}
