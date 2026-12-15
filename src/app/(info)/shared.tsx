export const supportEmail = "arnabmajumdar399@gmail.com";

export function Email({ topic }: { topic: string }) {
  return <a href={`mailto:${supportEmail}?subject=${encodeURIComponent("Picshow – " + topic)}`}>{supportEmail}</a>;
}

export function PolicyTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="info-heading">
      <span className="eyebrow">PICSHOW POLICIES</span>
      <h1>{children}</h1>
      <p>Last updated <time dateTime="2026-12-15">15 December 2026</time></p>
    </div>
  );
}
