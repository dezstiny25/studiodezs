# Supabase and Netlify setup

The site remains a static HTML/CSS/JavaScript website. Supabase provides admin authentication, shared portfolio projects and contacts, public inquiries, published invitation pages, image uploads, and guest RSVPs. Netlify builds and serves the static site.

## 1. Create a Supabase project and apply the database migrations

Create a Supabase project, install the Supabase CLI, then run these commands from the website folder:

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The migrations create the invitation, RSVP, site content, inquiry, and admin allowlist tables. Row-level security is enabled, and direct `anon`/`authenticated` table access is revoked. Edge Functions perform data access with the server-side service-role key.

## 2. Create and authorize the first admin

In Supabase Dashboard → Authentication → Users, create an account with the admin's email and a strong password. Confirm the email if confirmation is enabled. Copy the user's UUID, then add it using Supabase Dashboard → SQL Editor:

```sql
insert into public.site_admins (user_id)
values ('YOUR_AUTH_USER_UUID');
```

Only users listed in `site_admins` can use admin-only Edge Function actions. Do not put an admin password, service-role key, or other server secret in the website or Netlify environment.

For production invitations, open Supabase Dashboard → Authentication → URL Configuration. Set the Site URL to the production admin page (for example, `https://studiodezs.netlify.app/admin/`) and add that same exact URL under Redirect URLs. Use your custom domain's `/admin/` URL instead if that is the address visitors use. The Site URL must not remain `http://localhost:3000`; Supabase uses it as the fallback for invite links when no redirect URL is supplied. After opening a valid invite link, the admin page asks the new user to set a password.

## 3. Deploy the Edge Functions

```powershell
supabase functions deploy site-admin
supabase functions deploy invitations
supabase functions deploy rsvps
supabase functions deploy invitation-media
```

These functions verify Supabase Auth sessions and the `site_admins` allowlist for admin operations. Public inquiry submission and invitation/RSVP access use validated request data and unguessable invitation tokens. RSVP closure is checked by the server, not just hidden in the page UI. Invitation public/client links are bearer links; anyone who obtains one can use its corresponding access.

The Supabase Edge Function runtime supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. The service-role key is used only server-side. Do not copy it into any `SUPABASE_*` Netlify variable.

## 4. Connect the GitHub repository to Netlify

In Netlify, create or configure a site using the GitHub repository. The checked-in `netlify.toml` sets the publish directory to the repository root and runs `node scripts/generate-supabase-config.js` during the build.

Set these Netlify build environment variables:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (or use `SUPABASE_ANON_KEY` for the legacy anon key) |
| `SITE_URL` | The canonical public website origin, such as `https://studiodezs.com` |

The project URL and publishable/anon key are public client settings. The build script writes only those values to `supabase/public-config.js`. If the Supabase URL and key are both unset, the site builds with Supabase features unconfigured. If only one is set, the build fails rather than creating a partially configured site.

After connecting Netlify, verify the site name, custom domain, and deploy branch before enabling production deploys. No GitHub push or Netlify deploy is performed by this setup change.

For local development, set the same environment variables in the PowerShell session and run:

```powershell
node scripts/generate-supabase-config.js
```

The generated `supabase/public-config.js` is safe to publish when it contains only the project URL, publishable/anon key, and site URL. Never put the service-role key there.

## 5. Sign in and manage the site

Open `/admin/` and sign in with the authorized Supabase Auth email and password. From Account & studio, you can update the display name, email, password, and public contact links. Email changes may require confirmation from the existing email inbox.

The admin dashboard can:

- Publish portfolio project and studio-contact changes for all visitors.
- Review, search, mark read, export, and delete inquiries submitted through the public contact form.
- Create and publish invitation pages, upload invitation images, and share separate guest and client RSVP links.
- Open or close RSVP collection for published invitations. The server rejects RSVP submissions after closure.

Unpublished invitation drafts and the legacy Azi sample RSVP preview remain browser-local. Published invitations, responses, projects, contacts, and inquiries are shared through Supabase.

Client RSVP links include a private bearer token and display guest names, email addresses, attendance, and answers. Share them only with the intended client. Invitation images uploaded to the public storage bucket are publicly readable; do not upload sensitive images.
