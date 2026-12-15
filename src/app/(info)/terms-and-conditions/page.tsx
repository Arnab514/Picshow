import Link from "next/link";
import { Email, PolicyTitle } from "../shared";

export const metadata = {
  title: "Terms and conditions | Picshow",
  description: "Terms for using Picshow’s pose library, camera guides and accounts.",
};

export default function Terms() {
  return (
    <>
      <PolicyTitle>Terms and <em>conditions</em></PolicyTitle>
      <article className="info-copy">
        <p className="info-lead">Picshow helps you find pose ideas and use a visual guide while taking photos. By using Picshow, you agree to these terms.</p>
        <h2>Using the camera</h2>
        <p>Ask permission before photographing or sharing images of other people. Respect local rules and choose a safe location. Guides are suggestions, and their fit can vary with the photo, lighting and device.</p>
        <h2>Your account</h2>
        <p>Use an email address you control and keep your sign-in details private. Contact us if you suspect someone else is using your account. We may restrict access to protect users or prevent misuse.</p>
        <h2>Photo rights</h2>
        <p>You keep your rights in the photos you take. Only use reference photos you have permission to use. Library images and web results belong to their respective owners. Viewing an image in Picshow does not grant permission to republish or sell it. Check the original source and licence before reusing an image.</p>
        <h2>Responsible use</h2>
        <p>Do not use Picshow to harass or impersonate people, violate their privacy, bypass access controls or interfere with the service. Administrators must have permission to publish any image they upload.</p>
        <h2>Availability and charges</h2>
        <p>Picshow is currently free. Features and third-party content may change or become unavailable. If paid features are introduced, their prices and conditions will be shown before purchase. See our <Link href="/refund-policy">refund policy</Link> and <Link href="/privacy-policy">privacy policy</Link>.</p>
        <h2>Questions or concerns</h2>
        <p>For questions about these terms or to report a photo, contact <Email topic="Terms or photo rights" />.</p>
      </article>
    </>
  );
}
