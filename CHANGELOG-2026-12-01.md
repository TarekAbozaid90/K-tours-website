# K-tours website update — 1 December 2026

- Replaced `public/assets/logo.png` with the supplied golden Eye of Horus artwork.
- Corrected the Arabic name to **محمد قطايف** in public Arabic content and the privacy notice.
- Added 47 user-supplied tour photographs to the gallery seed list.
- Added a separate one-time seed key (`user_live_tours_gallery_seeded_2026`) so an existing Neon database receives the new gallery records on its next server start without resetting existing content.
- Updated the public gallery API to return up to 100 visible items.
- Kept the existing image lightbox and admin gallery tools.

Note: supplied gallery photos are referenced by their direct ImgBB image URLs; they are not copied into the ZIP or Neon database. If an ImgBB image is removed or its URL changes, that image will no longer load.
