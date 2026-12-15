# Bhagwati Industries

Website for wooden boards, doors, windows and made-to-order wooden items.
Express backend, SQLite database stored as a file, and a static interactive frontend in `public/`.

## Run

Requires Node.js 22.13 or newer (uses the built-in `node:sqlite` module).

```bash
npm install
npm start            # http://localhost:3000
npm run dev          # restarts on file changes
```

The database file is created automatically at `data/bhagwati.db` and seeded with 18 photo-based products on first run. One-time migrations replace the original unillustrated samples and add ten more photographed products, preserving existing products, IDs and enquiries. The unused custom-work sample is removed only if it has no enquiries.

## Static learning site

Run `npm run build:pages` to create a self-contained `pages-site/` folder for static hosting such as GitHub Pages. The folder must not already exist; to build another copy, run `node scripts/build-pages.cjs /path/to/new-output-directory`. The static version contains the built-in 18 product samples, not the live database or enquiries. Search, filters and the interactive journey work; the enquiry form is visible but cannot submit, and admin features are unavailable. Product changes require a new build and publication.

## Configuration

| Variable      | Default                  | Purpose                                              |
|---------------|--------------------------|------------------------------------------------------|
| `PORT`        | `3000`                   | HTTP port                                            |
| `DB_FILE`     | `data/bhagwati.db`       | SQLite database file path                            |
| `ADMIN_TOKEN` | unset (admin disabled)   | Shared token for `/api/admin/*`, sent as `x-admin-token` |

## API

Public:

- `GET /api/health`
- `GET /api/categories`: categories with product counts
- `GET /api/products?category=&q=&sort=` (`sort`: `id_asc`, `price_asc`, `price_desc`, `newest`)
- `GET /api/products/:id`
- `POST /api/enquiries`: `{ name, phone, email?, quantity?, product_id?, message? }`

Admin (requires `x-admin-token`):

- `GET /api/admin/enquiries`
- `POST /api/admin/products`, `PUT /api/admin/products/:id`, `DELETE /api/admin/products/:id`
- The ten newly added photo listings show availability on enquiry. An admin update with an explicit boolean `in_stock` confirms their stock status.

## Homepage story

The homepage opens with a scroll story: trees, felling, then a crane collects nine individual logs and stacks them one by one into three stacks of three at the timber collection centre. The collection has its own extended scroll distance, while the other journey segments retain their original pacing. The original canvas logistics animation (`public/logistics.js`) continues as a carrier grips and lifts the completed dispatch stack, transfers it to a truck, lowers and releases the load, and retracts while the load is secured. The loaded truck then drives through a continuous panning landscape to the building marked "Bhagwati Factory", before fading into the interactive Three.js interior. Scroll backwards to reverse the sequence. The animation is rendered live, not a prerecorded video, and needs no external media. Three.js is served locally from `node_modules/three` at `/vendor/three`.

The yard and delivery landscapes extend to the viewport edges at different screen sizes, with centered road markings.

The old third-party freight clip is retained as `BACKUP_VIDEO_SRC` in `public/story.js`. It is not downloaded or displayed in the normal story. Open `/?logistics=backup` to explicitly preview the backup instead of the original loading animation; that mode requires an internet connection and still transitions into the factory arrival. No automatic fallback loads third-party footage.

The collection centre and Bhagwati Timber Yard are two views of the same landscaped world, not separate backgrounds. The camera pans and gently widens from the numbered stock piles towards the parked carrier and truck; loading begins after that approach. The third stock pile is the actual crane cargo: lifting it leaves that plot empty, without a duplicate stack or a floating yard-name box. Backscroll returns the same bundle to its original place. Both canvases use the same scene renderer, scenery, stock and camera state during their overlap. One continuous sky, hills, parallax woodland and ground extend from the yard to Bhagwati Factory. The cached yard artwork contains only transparent local details, avoiding a second horizon or a rectangular background seam. Roadside trees retain their world identity as the camera travels instead of resetting at repeating intervals. Scrolling backwards restores the same view.

Run the loading, yard-camera, cargo-handoff, guided-tour, stock-hall and log-conversion regression tests with `node --test tests/*.test.mjs`.

Inside, a larger industrial hall starts with **01 / Logs to boards** at a guarded log-conversion saw bank. Round timber with visible end grain moves through the fixed blades and progressively becomes a stack of rough-sawn boards; the remaining log and emerging boards meet at the saw plane. Extended rollers lead into the timber feed, cutting line and board press. This is a stylized process illustration, not a machinery operating guide. Use **Pause** to stop the whole line, including conversion; reduced-motion users start with it paused. Animation runs only while the interior is visible.

The production floor has a dedicated scroll runway, counting the log-conversion view already visible during factory arrival so the first stage needs no extra scrolling compared with the following stations. It stays close as the guided tour visits **01 / Logs to boards**, **02 / Timber feed**, **03 / Cutting**, **04 / Board press** and **05 / Finished products**, then zooms out to the **Full floor**. Selecting a view or dragging takes manual control until the next guided stop; continuing to scroll resumes the sequence. **Next: 02 / Timber feed** provides an explicit first-step alternative. Three taller, widely spaced roof frames keep the hall open. A compact title badge leaves the centre clear; machinery controls and the showroom link share the bottom stage-navigation dock instead of a floating top box. The overview centres the factory name at the top. All five stage signs use matching screen sizes, stay in front of structural beams, and avoid the header and each other on smaller screens. The finished-products sign sits low at the front of the product display. The Products view includes keyboard-accessible product buttons as an alternative to selecting the 3D models. Guided moves are instant for reduced-motion users. Lighting, contact shadows, floor arrows and station highlighting help orient the tour; the press engages as each board passes beneath it.

After the full-floor view, an original canvas delivery scene (`public/dispatch.js`) follows the finished boards outside. A forklift lifts and loads a flat-board pack, straps secure it, and the truck drives from Bhagwati Factory to **Bhagwati Godown**. A receiving forklift lifts the same pack off the trailer and stores it in the godown. Cargo handoffs, vehicle travel and camera motion follow scroll progress and reverse on backscroll; no prerecorded clip or additional media is used. The existing inbound truck defaults to log cargo; the outbound truck carries flat boards.

After unloading, the camera approaches the godown entrance and continues into a large Three.js stock hall (`public/godown.js`). A four-screen scroll tour reveals supported plywood, MDF and blockboard stacks, upright door storage and racks of wooden windows, then returns to a wide hall view. **Full godown**, **Boards**, **Doors** and **Windows** buttons provide direct bay selection until the next guided stop. These are illustrative stock models, not live inventory or confirmed product specifications. Reduced-motion mode switches between still bay views without the entrance zoom or travelling camera. The hall reuses the factory's renderer and existing product models, with no extra WebGL context or external media.

The interior stock hall remains behind the real-photo collection links as the actual catalogue rises into view. This is normal page scrolling, not a video or a nested scrolling panel. Scrolling back retraces the hall, entrance, storage and delivery before restoring the factory tour. Collection previews and the factory's **View real product photos** links filter the live catalogue; search, photo previews and enquiries remain available. The forest/logistics timeline, factory close-up runway and delivery/godown/showroom runway occupy consecutive grid rows.

The catalogue continues directly into **Chapter 10 / Your project**, with a visible enquiry link after the product collection. Factory, showroom and enquiry share a grid-based journey: the sticky scene stays behind the content and ends at the journey boundary, without a negative-margin overlap. The enquiry form is always visible in normal document flow, including on phones. Product **Enquire** buttons carry the selected product into the form; reduced-motion navigation is immediate.

Workers are part of the illustrated journey: a forestry crew uses saws and steps back opposite the falling trees, a hard-hat worker signals beside the factory entrance as the truck arrives, and four 3D operators stand at separate control stations outside the moving production line, including log conversion. Operators wear high-visibility workwear, helmets and hearing protection. Their subtle arm/head movements pause with the machinery and start still for reduced-motion users. The arrival worker's gesture follows scroll progress, so reversing the journey remains deterministic. These are stylized figures, not a safety-training simulation.

The timber collection centre also has a clipboard-carrying stock checker and a directing worker in front of the log stacks. A separate pair stands at the exit side of Bhagwati Timber Yard, clear of the carrier's loading area, before the truck departs.

The opening landscape uses locally generated, cached tree artwork with branching trunks, bark, irregular leaf clusters, distant woodland, warm light and drifting pollen. Pointer movement gently changes the canopy sway and depth. The forest breeze is always on, including when reduced motion is requested; scroll-driven felling and log gathering still work. No stock photography or additional external media is loaded.

The collection centre has a timber shed, wooded surroundings, a textured gravel yard, tyre tracks, bearer-supported stacks and numbered stock markers. Choose **Intake**, **Sorting** or **Dispatch**, or tap a log stack, to highlight that area and read its description. The buttons provide the same interaction for keyboard users. Dragging or scrolling on the canvas does not select a stack.

## Notes

- The original `index.html` (KV freight template) is kept for reference and is not used by the site.
- The catalogue uses the 18 supplied photos, stored in `public/images/products/`, with two large cards per row on desktop and one on phones. Selecting a photo opens a larger view; mouse movement adds a CSS perspective tilt (not a reconstructed 3D model), disabled for reduced-motion preferences.
- Product names describe the supplied photos. Prices are on enquiry; wood species, grades, thicknesses and sizes are not inferred from the images. Confirm specifications and availability before going live. Edit products through the admin API or in the database.
