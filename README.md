# Posely

Posely is a mobile-first pose guide: find a pose, line it up over the live camera, and follow a pose-specific tip. The guide never appears in the captured photo. Photos are captured and saved or shared from the user's device; this app does not upload them.

## Finding a pose

- **Library.** India (by place), Rides (bikes, cars, scooters), Lifestyle, Couples, Solo, Groups, Occasions, Travel and Urban. A pose can appear in more than one category. Place names mean "a good pose for this place"; not every reference photo was taken there. The catalog lives in [`src/lib/poses.ts`](./src/lib/poses.ts) and [`src/lib/poses-india.ts`](./src/lib/poses-india.ts), and the photos are served by Unsplash.
- **Web search.** Every search also looks on the web through [`/api/search`](./src/app/api/search/route.ts). It uses Pexels when `PEXELS_API_KEY` is set, and Openverse otherwise. Openverse needs no key, but anonymous use is limited and it has fewer posed photos. Photo credits are shown on each result.
- **Google.** Google's image search API is closed to new customers, so the app links to Google Images instead. Save a photo there and open it with **Use my own photo**.
- **Use my own photo.** Any photo on the phone can become a guide. It stays on the device.

## Admin setup

1. Follow **Connect Supabase** below, then run [library.sql](./supabase/library.sql) once in the project's SQL Editor. This creates the pose table, private image bucket and admin policies. Then run [private-images.sql](./supabase/private-images.sql) to allow reads of published images. If you already ran library.sql, run only private-images.sql.
2. Sign up with the account you want to use. Copy its UUID from Authentication > Users. Replace the placeholder in this SQL and run it in the SQL Editor.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"posely_admin": true}'::jsonb
where id = 'YOUR-ADMIN-UUID'::uuid;
```

3. Restart the dev server after setting the environment variables. Sign out and back in to refresh the role. Open [Manage library](/admin) from the site footer.
4. Choose an image you can publish, add a title and a camera tip, and select a collection and tags. **Couples / Selfies** also populates the Couple selfies card. Refresh the homepage to see changes.

Featuring moves an upload ahead of other results. Hiding removes it from browsing and search. After the private image migration, only admins can fetch hidden photos. Previously downloaded copies or cached public URLs may remain available. Built-in poses use the dashboard described below. To revoke access set the flag to false and refresh sessions. Existing tokens can retain access until expiry.

The six built-in selfie references are on Unsplash. [Cheek to cheek](https://unsplash.com/photos/man-and-woman-taking-selfie-nEcgKHzBvGo), [Side by side](https://unsplash.com/photos/a-smiling-couple-wearing-glasses-outdoors-qJZNZdEwuXw), [A kiss on the cheek](https://unsplash.com/photos/couple-taking-a-selfie-with-a-kiss-bEDYZkDWbv0), [The wide-angle laugh](https://unsplash.com/photos/couple-taking-a-selfie-in-a-park-during-autumn-rZovcwT-9GM), [Over my shoulder](https://unsplash.com/photos/a-couple-takes-a-selfie-outdoors-XF6vZydSD7g), [Sunday morning](https://unsplash.com/photos/a-happy-couple-takes-a-selfie-in-bed-h0woDwdKvRA).

## Managing the 165 built-in poses

Run [builtins.sql](./supabase/builtins.sql) once after the existing library and private image migrations. Deploy the updated app. No bulk import or new key is needed. The first tab in /admin shows the original catalog with any saved changes applied.

- Search for a pose or filter by category and visibility. Select its thumbnail to edit its title, tip, description, tags, collections or photo.
- Choose Hidden to unlist a pose. Move to trash removes it from the library and keeps an editable copy. Filter by Trash, select a pose and choose Live or Hidden before restoring.
- Use original photo keeps text edits. Reset and publish original removes the override, including a replacement image, and restores the shipped entry.
- The original Unsplash files and bundled guides stay intact. Replacement images use the private pose-library bucket. Only live replacements are served to visitors. After saving, refresh the homepage to load changes.

## Search descriptions and new guided poses

Run [guided-poses.sql](./supabase/guided-poses.sql) after [builtins.sql](./supabase/builtins.sql) and before deploying the new version. The script adds search descriptions to existing uploads and lets the gallery serve saved guides for live poses.

- **Uploads** supports a search description on the new photo form and an **Edit search description** action on each existing photo. Add words for details people might search for, such as clothing, locations or props. Titles, camera tips, tags and collection names still work for uploaded photos.
- **Built-in poses > Add pose with camera guide** creates an additional library entry. Choose a clear photo, review the cutout and outline, enter a title and posing tip, and select one or more collections. Save as Live to publish or Hidden to review later.
- The admin browser generates the guide with MediaPipe. If no person is detected, choose a clearer photo. The server stores all three images in the private storage bucket. The database stores their placement and search details. Visitors open the saved guide directly. Original bundled images stay unchanged.

## Library management

Run [library-management.sql](./supabase/library-management.sql) in the Supabase SQL Editor after [guided-poses.sql](./supabase/guided-poses.sql), then deploy the updated app. It preserves existing assignments. No additional keys are required.

- **Admin > Categories** lets you add, rename, reorder and delete categories and subcategories. New categories have a General subcategory. Assign a live pose to make a collection visible. Removing a category leaves its poses in All poses and any remaining collections. Use the Uncategorized filter in Built-in poses or edit an upload to reassign it.
- **Pose for** is available when creating or editing a pose. Auto uses the original Solo / Men and Solo / Women assignments. Male and Female target one filter. Both appears under either filter. Unspecified appears only under All. Web results and unclassified saved web photos are available under All.
- **Delete permanently** is available on each upload and in the built-in editor, including Trash. Confirm only if you intend to remove the pose permanently. For uploaded and guided poses, the database row and associated Storage files are removed. For bundled poses, a permanent suppression record prevents the original from reappearing. Source files, third-party originals and previously downloaded copies are unaffected. Use Trash instead for a reversible removal.
- If a Storage request fails, select **Retry pending file cleanup** in admin. This retries only files already queued for deletion. Refresh the public library after making changes.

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

1. Copy `.env.example` to `.env.local`. In Vercel, add the same three server variables under Project Settings > Environment Variables. Use separate session secrets per environment.
   - `SUPABASE_URL` is the project URL from the Supabase Connect dialog.
   - `SUPABASE_ANON_KEY` takes the publishable key or legacy anon key. Never use a secret or service role key here. The routes rely on row-level security.
   - `SESSION_SECRET` encrypts HTTP-only session cookies. Generate a random value locally with the command below. Keep it stable across deployments. Changing it signs everyone out.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

2. Run [schema.sql](./supabase/schema.sql) once in the Supabase SQL Editor. Complete **Admin setup** above for storage and library tables.
3. Enable email/password sign-in. If email confirmation is enabled, edit **Authentication > Email Templates > Confirm signup**. Replace the default confirmation link with this code template so the user can finish registration inside Posely. See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).

```html
<p>Enter this code in Posely to confirm your email</p>
<p><strong>{{ .Token }}</strong></p>
```

4. Remove the previous `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` variables. Redeploy and sign in again. Previous builds may still contain public values. Retire outdated deployments if needed. Local sessions from the browser SDK are not reused.
5. Test sign-in and upload a pose as an admin. Confirm in a separate signed-out browser that a published pose loads and a hidden pose returns 404. Production sessions require HTTPS. The route throttle is local to each running instance. Configure shared limits in your deployment firewall for production traffic.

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
node tests/backend.mjs
```
