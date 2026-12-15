import { Email, PolicyTitle } from "../shared";

export const metadata = {
  title: "Refund policy | Picshow",
  description: "Picshow’s current payment status and how to report an unexpected charge.",
};

export default function Refunds() {
  return (
    <>
      <PolicyTitle>Refund <em>policy</em></PolicyTitle>
      <article className="info-copy">
        <p className="info-lead">Picshow is free to use. We currently accept no payments and offer no paid subscriptions.</p>
        <h2>Refunds and cancellations</h2>
        <p>There are no purchases to refund or subscriptions to cancel. Creating an account, installing Picshow or using the camera does not start a paid plan.</p>
        <h2>Seen a charge you don’t recognise?</h2>
        <p>If a payment appears to be associated with Picshow, email <Email topic="Unexpected charge" />. Include the date, amount, currency and merchant name shown on your statement so we can investigate.</p>
        <p className="info-note">Do not send card numbers, bank login details, PINs or one-time passwords.</p>
        <h2>Future paid features</h2>
        <p>If Picshow introduces paid features, we’ll update this page before accepting payments. It will explain eligibility, cancellation options, how to request a refund and when to expect it.</p>
      </article>
    </>
  );
}
