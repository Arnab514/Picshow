# Posely

Posely is a mobile-first pose guide: find a pose, line it up over the live camera, and follow a pose-specific tip. The guide never appears in the captured photo. Photos are captured and saved or shared from the user's device; this app does not upload them.

## Finding a pose

- **Library.** India (by place), Rides (bikes, cars, scooters), Lifestyle, Couples, Solo, Groups, Occasions, Travel and Urban. A pose can appear in more than one category. Place names mean "a good pose for this place"; not every reference photo was taken there. The catalog lives in [`src/lib/poses.ts`](./src/lib/poses.ts) and [`src/lib/poses-india.ts`](./src/lib/poses-india.ts), and the photos are served by Unsplash.
- **Web search.** Every search also looks on the web through [`/api/search`](./src/app/api/search/route.ts). It uses Pexels when `PEXELS_API_KEY` is set, and Openverse otherwise. Openverse needs no key, but anonymous use is limited and it has fewer posed photos. Photo credits are shown on each result.
- **Google.** Google's image search API is closed to new customers, so the app links to Google Images instead. Save a photo there and open it with **Use my own photo**.
- **Use my own photo.** Any photo on the phone can become a guide. It stays on the device.

## Camera

- The guide can be an outline, the person only, or the full photo, each with its own visibility.
- Drag to move the guide. Pinch to zoom the camera, or to resize the guide while **Pose size** is open.
- Landscape works by turning the phone. If rotation is locked, tap **Portrait** to switch: the guide and icons turn, and the saved photo comes out the right way up.
- There is also a timer, grid, 3:4 / 9:16 / 1:1 frames, and a strip to change pose without leaving the camera.

Library poses have ready-made cutouts in `public/guides`, listed in `src/lib/guides.json`. A library pose without one, a web photo, or the user's own photo is cut out on the device by MediaPipe. Its model is in `public/models`; its runtime loads from jsDelivr, at the version pinned in [`src/lib/pose-cutout.ts`](./src/lib/pose-cutout.ts). Keep that version in step with `package.json`.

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

## Better web results

Create a free key at [pexels.com/api](https://www.pexels.com/api/), add it to `.env.local` as `PEXELS_API_KEY`, and restart the server. Set it on your host too. The key is only used on the server.

## PWA and mobile

The app includes a web manifest, installable SVG icons, an Apple home-screen icon, and a service worker that caches the home page and app assets for offline navigation. Browsers show their own install prompt when supported; iOS users can use Safari's **Share → Add to Home Screen**. Deploy over HTTPS for camera access, service workers, and PWA installation. The service worker cache is versioned so installed copies can replace stale cached app assets after an update.

The app uses browser camera APIs, so test on physical iOS and Android devices before release. Camera zoom uses the phone's camera zoom when the browser exposes it, and falls back to digital zoom otherwise. Pinch gestures are handled inside the camera preview rather than zooming the page; page zoom remains available elsewhere for accessibility. Flashlight control is shown only when supported by the active camera and browser. Browsers cannot display the full native camera app UI inside a web page, and camera controls vary by device.

## Useful commands

```bash
npm run lint
npm run build
```
