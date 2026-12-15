import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import "./info.css";

export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site-shell info-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Picshow home">
          <span className="brand-mark" aria-hidden="true" />picshow
        </Link>
        <Link className="info-back" href="/#pose-library">
          <ArrowLeft size={16} aria-hidden="true" /> Back to poses
        </Link>
      </header>
      <main className="info-page">{children}</main>
      <SiteFooter />
    </div>
  );
}
