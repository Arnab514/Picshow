import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Profile } from "./profile";
import "./profile.css";

export const metadata = { title: "My profile | Picshow", robots: { index: false } };

export default function ProfilePage() {
  return (
    <div className="site-shell profile-page">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Picshow home">
          <span className="brand-mark" aria-hidden="true" />picshow
        </Link>
        <Link className="sign-in-button" href="/#pose-library"><ArrowLeft size={16} /> Explore poses</Link>
      </header>
      <main><Profile /></main>
    </div>
  );
}
