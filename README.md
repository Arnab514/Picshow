# Posely

Posely is a mobile-first pose guide: browse pose photos by category and subcategory (for example, Travel → Mountains or Beaches), line up a translucent reference over the live camera, and follow a pose-specific tip. Adjust the reference visibility or mirror it to make matching easier. The reference does not appear in the captured photo. Photos are captured and saved/shared from the user's device; this app does not upload them.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on a phone or use your computer's camera to try the guide. Browser camera access requires HTTPS, except on localhost, and the user must grant permission.

## Connect Supabase

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and add the project's URL and publishable (or legacy anon) key.
3. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
4. Enable email/password sign-in in **Authentication → Providers**. Configure email confirmation and redirect URLs for your local and production app URLs.

New users are added to Supabase Auth. Their display name is also created in `public.profiles`; row-level security limits profile access to its owner. Manage and review registered users from **Authentication → Users** in the Supabase dashboard.

## PWA and mobile

The app includes a web manifest, installable SVG icons, an Apple home-screen icon, and a service worker that caches the home page and app assets for offline navigation. Browsers show their own install prompt when supported; iOS users can use Safari's **Share → Add to Home Screen**. Deploy over HTTPS for camera access, service workers, and PWA installation. The service worker cache is versioned so installed copies can replace stale cached app assets after an update.

The app uses browser camera APIs, so test on physical iOS and Android devices before release. Camera zoom uses the phone's camera zoom when the browser exposes it, and falls back to digital zoom otherwise. Pinch gestures are handled inside the camera preview rather than zooming the page; page zoom remains available elsewhere for accessibility. Flashlight control is shown only when supported by the active camera and browser. Browsers cannot display the full native camera app UI inside a web page, and camera controls vary by device.

## Useful commands

```bash
npm run lint
npm run build
```
