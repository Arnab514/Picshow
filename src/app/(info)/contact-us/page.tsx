import { ArrowUpRight, Mail } from "lucide-react";
import { supportEmail } from "../shared";

export const metadata = {
  title: "Contact us | Picshow",
  description: "Get help with the Picshow camera, your account, privacy or a payment question.",
};

const topics = [
  ["Camera or account help", "Tell us what you tried, what happened and which device and browser you used."],
  ["Privacy or photo removal", "For a library image, include the pose title or page link. For an account request, write from the email you signed up with."],
  ["Payment question", "If you see an unexpected charge, include the date, amount, currency and merchant name on your statement."],
];

export default function Contact() {
  return (
    <>
      <div className="info-heading">
        <span className="eyebrow">PICSHOW SUPPORT</span>
        <h1>Contact <em>us</em></h1>
        <p>Choose a topic to open your email app, or write to us directly.</p>
      </div>
      <article className="info-copy">
        <a className="support-email" href={"mailto:" + supportEmail}>
          <Mail aria-hidden="true" size={21} /> <span>{supportEmail}</span>
        </a>
        {topics.map(([topic, hint]) => (
          <section className="support-topic" key={topic}>
            <h2>
              <a href={`mailto:${supportEmail}?subject=${encodeURIComponent("Picshow – " + topic)}`}>
                {topic} <ArrowUpRight aria-hidden="true" size={20} />
              </a>
            </h2>
            <p>{hint}</p>
          </section>
        ))}
        <p className="info-note">Please leave out passwords, verification codes, card numbers and private photos.</p>
      </article>
    </>
  );
}
