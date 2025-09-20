Gridiron Give - Frontend Prototype

This is a local, frontend-only prototype of the Gridiron Give crowdsourcing site. It implements the requested features using LocalStorage and simple mailto links to simulate email notifications.

Files
- index.html - main single-page UI
- style.css - styles
- app.js - application logic (stores data in localStorage)
- gridirongivelogo.png - logo image

How it works (prototype limitations)
- All data is saved in the browser's LocalStorage (no backend). Open the site in a single browser and data will persist per browser profile.
- Donation "emails" are simulated using mailto: links which open the user's email client (this is a prototype; for production, integrate an email provider).
- Payments are not processed. To accept real money, integrate a payment processor (Stripe, PayPal) and a server-side component.

Quick start
1. Open `index.html` in a browser (double-click or serve with a static file server).
2. Register as a player to create an account and then upload a photo.
3. Manage equipment via the Equipment Bank in the dashboard: edit prices there and click "Save Changes" to publish. Floating draggable tags on the image have been disabled in this prototype.
4. On the home page, search for players and open their public page to donate to items.

Next steps for production
- Add a backend (Node/Express, Next.js, or similar) with a database to store users, images, tags, and donation transactions.
- Integrate a payment processor (Stripe) for real payments and webhooks to record successful charges.
- Send real email notifications via transactional email provider (SendGrid, Mailgun).
- Add authentication with password hashing and sessions/JWT.
- Secure file uploads and serve images from cloud storage (S3).

Notes
- This is intentionally minimal and self-contained to demonstrate the core flows.
- If you'd like, I can continue and scaffold a basic Node/Express backend and Stripe integration next.
