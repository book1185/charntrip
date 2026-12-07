# Charntrip

Charntrip keeps trip dates, daily plans, bookings, travelers, and costs together
in one shared workspace. Built with Next.js 16, Google sign-in, Prisma, and
shadcn/ui.

## Get started

Use Node.js 24 (or Node.js 20.19+ / 22.12+):

```bash
nvm use
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Google sign-in

Create a Google OAuth web client and add its credentials to `.env.local`, along
with a random `AUTH_SECRET` of at least 32 characters. Register this callback
URL in Google Cloud for local development:

```env
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
AUTH_SECRET=your-long-random-session-signing-secret
```

Generate a secret with `openssl rand -base64 32`.

`http://localhost:3000/auth/callback`

For the deployed app, register `https://charntrip.vercel.app/auth/callback` as
an authorized redirect URI in the same Google OAuth client used by Vercel.

Google OAuth uses PKCE. The app validates the callback, reads the verified
Google profile, and signs a seven-day HttpOnly session cookie locally. No
Supabase Auth project or browser key is used for sign-in.

## Prisma database access

Prisma connects to a Postgres database for server-side, type-safe queries. The
example below uses Supabase Postgres; use the connection details for your
chosen Postgres host. Add both connection strings to `.env.local`:

```env
# Runtime queries use Supabase's transaction pooler (port 6543).
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Prisma CLI commands use a direct connection, or the session pooler (port 5432).
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@<region>.pooler.supabase.com:5432/postgres"
```

Copy the actual URLs from Supabase's **Connect** panel. If the direct database
host is unavailable on your network, use the session pooler URL for
`DIRECT_URL`. Keep these database URLs private; only the `NEXT_PUBLIC_` values
are intended for browser code.

For verified TLS, download the database CA certificate from **Database →
Settings → SSL Configuration**, save it as `supabase-ca.crt` in the project
root, and add `sslmode=verify-full&sslrootcert=./supabase-ca.crt` to both
connection URLs. The local certificate file stays ignored by Git.

For serverless deployments such as Vercel, set `DATABASE_CA_CERT_BASE64` to the
single-line base64 encoding of `supabase-ca.crt`. The Prisma adapter uses that
certificate directly and does not need to read the local file at runtime.
Generate the value with `base64 < supabase-ca.crt | tr -d '\n'`, or paste the
contents of the PEM file directly into the variable. In Vercel, apply the
variable to the Production environment and redeploy. If the callback log
reports `DB_CA_INVALID`, replace the value with the certificate contents or
the command output. If it reports `DB_URL_MISSING` or `DB_URL_INVALID`, check
the Production `DATABASE_URL`.

The server-only Prisma client is in `src/lib/prisma.ts`. Call
`getPrismaClient()` from a Server Component, Route Handler, or Server Action.
Authenticate users on the server with `getCurrentUser()` from `src/lib/auth.ts`
before querying user-owned data. Prisma uses the configured database role and
does not automatically scope queries to the signed-in user.

The user and role schema is in `prisma/schema.prisma`. After configuring the
database, apply the checked-in migration with `npx prisma migrate deploy`, then
run `npm run prisma:generate`. The Prisma CLI reads `.env.local`; runtime code
reads `DATABASE_URL` through Next.js. Use `npm run prisma:studio` to inspect
the configured database.

### PDF export and view-only links

Open **Share / PDF** beside the trip title (the share icon on phones). Choose
whether to include costs and attachments, then open **Preview & save PDF**.
The preview prints a flowing A4 document with page numbers, maps and clickable
resources. **New page per day** starts each date on a fresh page; long days and
long notes continue across as many pages as needed. Choose **Save as PDF** in
the browser print dialog; paper size and page range remain adjustable there.
Page-number support depends on the browser's print engine.

Trip owners can create a public, view-only HTML link with a one-day, seven-day,
30-day, custom date/time, or unlimited lifetime. The same link reads the latest
saved plan and refreshes every minute while visible. Costs are excluded by
default. Traveler emails, payment records and allocation details are never
included. The cost and attachment switches also control the public reader
when you save its settings. Canceled bookings are omitted.

Uploaded resources stay private in storage. Shared asset routes check the
link's expiry and visibility settings on every request. Disabling a link
immediately blocks future page and asset requests; creating another link gives
it a new token. PDFs keep their downloaded contents. Attachment links inside a
PDF use the public link when its visibility settings allow it; otherwise they
require trip account access. Shared attachment links stop working when their
link expires or is disabled. Apply migration
`20261202010000_add_trip_public_links` before using this feature.

### Planning a trip

- Use **Add dates** to enter one date or a range. The planner fills dates
  between the existing and new days so the itinerary keeps a continuous calendar.
- For overnight or cross-zone stops, open **Overnight or different time zones**
  and enter the local clocks, end date, and time zones. The stop stays on its
  start day and displays both local endpoints. Elapsed time appears when both
  times resolve to a single instant.
- Set a default currency for new costs on the trip. Each cost can use a
  different currency. Budget totals are shown by currency.

- Add travelers once. Set each day's roster from **Attendance** on the itinerary, or use the **Travelers** tab to review all days. A stop follows its day by default. Choose specific travelers for an exception.
- Save a stay, rental, or pass as one booking, then use a transport stop to show where you use it. Booking cards repeat across their dates. Any linked cost appears once in Budget. A stay counts checkout date minus check-in date. Rentals show calendar days touched, elapsed time when both times are known, and any agreed billable days separately.
- Grab the handle to reorder a card or drop it onto a different day tab. The card menu offers the same moves, and the handle supports the Up and Down keys. A booking move shifts its whole date range and asks you to review the dates. Choose **Sort by time** to replace the manual order.
- Plan a stop or booking with no price, then use **Add cost** when you have one. A cost can stand alone or link to a day, stop, or booking. **Who covers this?** is where you pick trip total only, selected travelers, a fixed rate, custom shares, one traveler, or reference only. Linked even splits can follow attendance.
- Use one cost per room or fare group when amounts or payers differ. Add payments separately from shares, including deposits and payments made by individual travelers. Estimates and actual costs appear separately. Reference prices stay visible outside the totals.

### Work from JSON

Use **Import JSON** in the trip library to start a trip, or **Edit JSON** in a trip to download a version 1 plan and apply changes. The editor includes a starter and field guidance.

Pasting or opening a plan can repair Markdown code blocks, trailing commas, comments, single quotes, and unquoted keys. The editor shows the repaired JSON before saving. It also converts common field aliases such as `travelerIds` and room `guests`, and wraps a single traveler reference in a list. A missing or ambiguous traveler still needs a valid reference.

- Keep existing record IDs when updating. Use an alias like `new:car` to reference a new record in another part of the same import.
- List travelers as names or `{ "id": "new:maya", "name": "Maya", "email": "maya@example.com" }` records. You can use `people` or `users` as the roster field when pasting a generated plan. Manage account access under **Share trip**.
- Refer to travelers by ID, unique name, or unique email, including for a cost's shares and payers. Traveler lists also accept `"all"`. A stop with `"travelers": null` follows its day. Day `order` entries use `stop:<id>` and `booking:<id>`. When changing a stop's day or booking's range, update the affected order lists as well.
- A stay can include `rooms`, each with a `title`, `travelers`, optional `startDate` and `endDate`, and an optional `cost` ID from that stay's costs. Exports include room guests and cost links.
- Stops can include `googleMapsUrl` for a direct map link, `endDate` (local calendar date), `startTimeZone` and `endTimeZone` (IANA identifiers such as `Asia/Tokyo`). `null` clears a time zone or resets the end to the start day. `trip.currency` sets the default for new costs with no currency.
- Costs use `amount`, `perTraveler` with selected travelers, or `shares` keyed by a traveler reference. Leave date and other context fields out for a trip-wide cost.
- Supply the full record for each change. Omitted records stay as they are. Use the `remove` lists for deliberate deletions. The import saves in one transaction, with validation errors reported before any changes are committed.

### Planner data

`TripDay`, `Traveler`, and `DayAttendance` hold the schedule and roster. `ItineraryItem` and `BookingDay` store manual positions within each day. `Booking` is the source of truth for the date range. `MoneyEntry` holds a cost, `MoneyEntryShare` holds the allocations, and `MoneyEntryPayment` holds the payment records. Apply the checked-in migrations to the configured database before using the planner.

On first sign-in, `aussarassakorn1185@gmail.com` is created as a superadmin;
other users start as normal users. Superadmins can change roles in Manage users;
admins can view the list. At least one superadmin must remain. Existing signed
sessions are registered when they next visit their trips. Normal users can
create trips and share them with existing view-only accounts. View-only users
see only trips shared with their account. These permissions are checked in
server actions and database queries.

## Trip files

Attach photos, tickets, PDFs, Office documents, calendars, and receipts to a
trip, stop, booking, or cost. Files stay in a private `itinerary-private-files`
bucket and are opened through an authenticated app route. Each file can be up to
15 MB. Trip covers and the existing stop and booking image fields also accept an
image URL or a separate private image upload up to 4 MB.

The app issues short-lived upload URLs only after checking that the signed-in
user owns the trip. Planner JSON keeps attachment references for the same trip,
but it does not contain the file bytes. A new trip cannot reuse those references;
upload the files again after creating it.

Add the Supabase project URL and a server-side secret key to `.env.local`:

```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```

Find the URL and create a secret API key in Supabase under **Project Settings →
API Keys**. Never use the publishable key as `SUPABASE_SECRET_KEY`, and never
add the secret key to a `NEXT_PUBLIC_` variable. If `NEXT_PUBLIC_SUPABASE_URL`
is already configured, `SUPABASE_URL` can be omitted. Existing projects using
the legacy `service_role` key can set `SUPABASE_SERVICE_ROLE_KEY` instead.
Restart the dev server, open a trip you own, and edit a trip, stop, booking, or
cost. Use **Files** to attach tickets and documents, or the image field to set a
cover or card image.

## UI components

Follow [DESIGN.md](DESIGN.md) when changing a screen, interaction, or dialog.

shadcn/ui is initialized with the Radix component set. Components live in
`src/components/ui/`. Add more with:

```bash
npx shadcn@latest add <component>
```
