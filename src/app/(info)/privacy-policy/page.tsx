import { Email, PolicyTitle } from "../shared";

export const metadata = {
  title: "Privacy policy | Picshow",
  description: "How Picshow handles camera access, photos, saved poses, account details and searches.",
};

export default function Privacy() {
  return (
    <>
      <PolicyTitle>Privacy <em>policy</em></PolicyTitle>
      <article className="info-copy">
        <p className="info-lead">You can browse Picshow without an account. When you use the camera, your live preview and captured photos stay on your device.</p>
        <h2>Camera and reference photos</h2>
        <p>Picshow requests camera access to show you a live preview and take photos. When you select “Use my own photo”, your browser processes the image locally to make a guide. Picshow does not upload these personal photos. You choose whether to save a photo or share it with another app.</p>
        <p>Photos deliberately published by a library administrator are different. Picshow stores those images, any prepared cutouts and outlines, and their descriptions in Supabase so visitors can use them.</p>
        <h2>Accounts and sign-in</h2>
        <p>Supabase handles sign-in and stores account details such as your name and email address. If you choose Google, Google shares your sign-in identity and basic profile information with Supabase. Picshow uses this information to identify your account and check access to admin features.</p>
        <p>Picshow uses temporary cookies to finish sign-in and an encrypted session cookie that lasts up to 30 days. Sign out to end the session in this browser.</p>
        <p>AI Match starts with the camera unless you turn it off. While it is on, your device estimates face positions and body landmarks for up to two people and uses live face crops to preview suggested poses. These frames, measurements, previews and scores stay in memory on your device. Turn it off in the AI Match tab to stop tracking. Ask everyone in view before using it.</p>
        <h2>Pose activity</h2>
        <p>To understand which poses people use, Picshow records the pose ID, time and action in Supabase when you tap Try, open a guide, add or remove a favourite, take a photo, request a download or complete a share. Administrators can review these events. Signed-in events include your account ID. Guest actions have no account ID. Personal references are labelled as personal. These records contain no photos or filenames.</p>
        <p>To return you to a pose after sign-in, this browser remembers your selection, filters, search results and scroll position. The return link expires after 30 minutes. Deleting your account removes activity linked to it.</p>
        <h2>Saved poses and device settings</h2>
        <p>Your favourites and camera preferences are stored in this browser. Picshow also caches app files for faster loading. You can remove favourites in Saved, revoke camera permission in your browser settings, or clear site data to remove local settings and cached files. Clearing site data does not delete your account.</p>
        <h2>Search and external services</h2>
        <p>With the All filter selected, typing three or more characters can send your search to Picshow and on to Pexels or Openverse for web results. Search responses can be cached. Avoid entering private details in the search box.</p>
        <p>Picshow uses Vercel for hosting. Your browser also connects to image providers such as Unsplash and to jsDelivr for camera guide software. These services may receive your IP address, browser details and requested URLs when delivering content.</p>
        <h2>Contact and data requests</h2>
        <p>If you email us, we receive your address and the details you include so we can respond. To ask about your information, request a correction or account deletion, or report a library photo, email <Email topic="Privacy request" />. We may ask you to verify that the account belongs to you.</p>
      </article>
    </>
  );
}
