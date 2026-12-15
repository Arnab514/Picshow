import Link from "next/link";

export const infoLinks = [
  ["/contact-us", "Contact us"],
  ["/privacy-policy", "Privacy policy"],
  ["/terms-and-conditions", "Terms and conditions"],
  ["/refund-policy", "Refund policy"],
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="brand footer-brand" href="/" aria-label="Picshow home">
        <span className="brand-mark" aria-hidden="true" />
        <span>picshow</span>
      </Link>
      <nav aria-label="Support and policies">
        {infoLinks.map(([href, label]) => <Link href={href} key={href}>{label}</Link>)}
      </nav>
    </footer>
  );
}
