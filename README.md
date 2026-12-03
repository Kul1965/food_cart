# Babita Food Cart

Static food ordering website with a dark mint theme, responsive navigation and an optional Firebase-powered support chat and admin dashboard.

Live site: https://kul1965.github.io/food_cart/

## Pages
- Main food cart: `https://kul1965.github.io/food_cart/`
- Customer/admin support chat: `https://kul1965.github.io/food_cart/chat.html`
- Admin dashboard: `https://kul1965.github.io/food_cart/admin.html`

The shared navigation provides Dashboard, Menu, Chat, and Admin links. The chat and dashboard use light mint-green 3D cards against a dark background.

## Admin dashboard and live chat setup
The admin dashboard is designed for Firebase Realtime Database chat metrics and conversations. It requires Firebase configuration and a securely authorized admin account. Until configured, the dashboard clearly reports that live data is unavailable; it does not offer a hard-coded admin password.

1. Create a Firebase project, register a web app, enable Email/Password and Anonymous Authentication, and create Realtime Database.
2. Replace the `YOUR_*` placeholders in `firebase-config.js` with the web app settings and database URL.
3. Set admin custom claim `admin: true` using Firebase Admin SDK on a trusted server. Never set admin claims in browser code.
4. Configure restrictive Realtime Database rules and deploy over HTTPS. Have a developer review rules before storing real customer messages.

The admin dashboard currently shows chat conversation counts, message counts, and recent activity from Firebase. It does **not** show food orders: existing orders are stored in the customer's browser and need a shared backend before they can appear in the admin panel.

Without Firebase configuration, chat is a local browser demo and cannot synchronize across devices.
