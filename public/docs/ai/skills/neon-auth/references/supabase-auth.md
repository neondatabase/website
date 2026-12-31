# Migrate from Supabase Auth

Follow https://neon.com/docs/auth/migrate/from-supabase.md. Start with an inventory of the auth methods and database calls the app actually uses.

- **Passwords:** hashes can't be transferred. Users create new accounts or sign in with OAuth.
- **Users and sessions:** don't promise unchanged user IDs, sessions, or account linking. Plan the app's foreign keys with the owner.
- **`updateUser()`** can't change an email or password on Managed Auth.
- **Email verification** needs UI in the app. Codes work on shared SMTP, and links need custom SMTP.
- **Phone, SMS, and WhatsApp sign-in, SAML, and Web3** aren't supported on Managed Auth. If the user needs one, check whether the installed Better Auth version supports that exact flow. If that stays unresolved, keep Supabase Auth and stop the auth cutover. Managed Auth's Phone Number plugin is something else: existing users link a number.
- **`SupabaseAuthAdapter()`** keeps method names such as `signInWithPassword` and `signInWithOAuth`. Keep code that uses the adapter on those names, because they aren't interchangeable with Better Auth's own (`signIn.email`).
- **The Data API** is for existing PostgREST or `supabase-js` queries, or an app that can't use a Function. Using `@supabase/supabase-js` for auth alone doesn't justify it.
