# Babita Food Cart

Static food ordering site with an optional Firebase-powered private live support chat.

Live site: https://kul1965.github.io/food_cart/

## Chat

Open `https://kul1965.github.io/food_cart/chat.html`. The page has a dark WhatsApp-inspired layout, customer/admin modes, message search, quick replies, emoji button, mobile inbox, and live message updates when Firebase is configured.

**Important:** without Firebase configuration, chat is a local demo saved in the current browser only. It is not real-time across devices. To enable live customer/admin chat:

1. Create a Firebase project, register a Web App, enable **Authentication → Anonymous** and **Email/Password**, and create a **Realtime Database**.
2. Copy the Web App settings into `firebase-config.js` (replace the `YOUR_*` placeholders). Use your actual Realtime Database URL.
3. Set up an admin account and assign it the `admin: true` custom claim from a trusted server using Firebase Admin SDK. Never grant the claim from browser code. Example server-side operation: `await getAuth().setCustomUserClaims(adminUid, { admin: true })`.
4. Apply the rules below. The server-side admin claim is required for the admin inbox and must not be replaced with open public database rules.
5. Deploy the site over HTTPS. Then sign in as a customer with a display name or as an authorized admin using email/password.

Example Realtime Database rules:

```json
{
  "rules": {
    "conversations": {
      ".read": "auth != null && auth.token.admin === true",
      ".write": "auth != null && auth.token.admin === true",
      "$uid": {
        ".read": "auth != null && (auth.uid === $uid || auth.token.admin === true)",
        ".write": "auth != null && (auth.uid === $uid || auth.token.admin === true)",
        "messages": {
          "$messageId": {
            ".write": "auth != null && ((auth.uid === $uid && newData.child('senderRole').val() === 'customer') || (auth.token.admin === true && newData.child('senderRole').val() === 'admin'))",
            ".validate": "newData.hasChildren(['text','senderRole','senderName','timestamp']) && newData.child('text').isString() && newData.child('text').val().length <= 1000 && newData.child('senderName').isString() && newData.child('timestamp').isNumber()"
          }
        }
      }
    }
  }
}
```

Have a Firebase developer review database rules and auth setup before handling real customer data. This sample stores customer chat messages in Firebase; do not ask customers to send OTPs, card details, or passwords.

## Existing app features

- Food menu search, categories, favorites and recent items
- Persistent cart, quantity controls, coupon `BABITA10`, GST and pickup/delivery totals
- Local order history, status demo, reorder and printable invoice
- WhatsApp order sharing, customer reviews, opening hours and dark theme
- Local demo admin (PIN `1234`), PWA/offline support, responsive design

Orders and the local admin demo remain browser-local; they are not shared across devices unless a backend is added. The chat is similarly demo-only until Firebase is configured.
