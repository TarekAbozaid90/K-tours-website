# Deploy the K-tours booking and SEO update

1. Merge the feature branch into `main`. Render is configured to deploy changes to its existing service automatically.
2. Keep the current Render environment values. In particular, do not replace or delete the existing Neon `DATABASE_URL` or the administrator/session/IP-encryption secrets.
3. Ensure `PUBLIC_SITE_URL=https://k-tours.onrender.com` is present on the Render service.
4. Render runs `npm install --omit=dev` and `npm start`. The new `dotenv` dependency supports local development using `.env`; on Render, environment variables continue to be supplied by Render.
5. At startup, the server creates the customer, tour-enquiry and tour tables if absent. It does not delete existing reviews, gallery items or visitor records. The tour catalogue seeds once and never overwrites existing edited tour records.
6. Check `/api/health`, submit a website enquiry, verify it appears under Admin → Bookings and Admin → Customers, and review the public pages `/reviews`, `/tours`, `/robots.txt` and `/sitemap.xml`.

The admin dashboard is protected by the existing login. Keep production secrets out of GitHub and do not reset the Neon database during deployment.
