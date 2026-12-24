# Miracker

Miracker turns a personal health plan into a daily checklist, a walking chart and a history of readings. It supports email and password accounts, Google Identity Services, editable routines, optional trackers and CSV import. It works at desktop and phone widths.

## Run locally

Use Node 24.24.0 and npm. With fnm installed, run `fnm install` and `fnm use` in the project directory to select the version in `.node-version`.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no provider settings, email signup works and the development server creates its own libSQL file in `data/miracker.db`. The data lives on the server running Nuxt. New accounts start empty. Use fictional data during development.

1. Create an account with an email address and a password of at least 12 characters and at most 72 UTF-8 bytes. No display name is required.
2. Choose a goal, adjust the suggested checklist, set a weekly walking target and confirm the time zone.
3. Import readings or skip straight to Today. Use the account icon to change the routine or sign out.
4. Check an activity to earn 10 XP. Checking it again reverses the entry. A partial hydration log counts toward a streak. An imported or manually logged walking total takes precedence over checklist minutes for that day.
5. Open Health to log readings, inspect the history or import another file. Progress shows the current level, streak and milestone.

### Local HTTPS with Valet

With [Laravel Valet](https://laravel.com/docs/12.x/valet#proxying-services) configured for `.test`, run `valet proxy miracker http://127.0.0.1:3000 --secure` once. Keep Nuxt running on port 3000 and open [miracker.test](https://miracker.test). The proxy serves the Nuxt app without exposing the project folder. To remove the proxy, run `valet unproxy miracker`.

For Google sign-in, keep `http://localhost:3000` as the authorized local Google origin. On the Valet site choose **Continue via localhost**, sign in if needed and confirm the account in the window. The development server issues a single-use approval valid for 30 seconds. Each site gets its own session and notification permission. This sign-in option is disabled in production.

## Daily tools

Use **Today → Customize** to revisit onboarding. Meals, body measurements and practice tracking are optional. Files imported into Health never silently change your settings.

- **Meals**. Choose scheduled meals and enable suggestions. Pick a diet and cuisines, exclude allergens and add literal ingredient keywords. The built-in collection has 43 recipes across five cuisines. Open a dish to see amounts, steps, timing and alternatives. Swaps persist for that day. Confirm ingredients, food labels, certification and cross-contact yourself. The app does not certify recipes.
- **Walking**. Tap the clock on a scheduled evening to start, pause or resume. The browser keeps an unfinished timer for the local day. Confirm before midnight. Finishing early saves elapsed seconds. Checking the circle while idle logs the planned duration.
- **Cigarettes**. Log individual cigarettes, record a zero or correct the total. A daily counter entry overrides imported counts for that day in Progress. A confirmed zero completes the smoke-free check. Progress includes 7 and 30 day totals, averages over recorded days, and editable history.
- **Practices**. Turn on Namaz, zikr and fasting independently. Prayer details and fasting status are self-reported. Fasting plans use weekdays and optional Hijri dates with a calendar adjustment. Use Progress to revisit previous dates.
- **Health and FAQ**. Health shows the latest reading on each card. Open it for history, a trend of up to 12 readings, a browser-local pin and an explanation. Adults who opt in can see BMI based on the latest height and weight. FAQ is searchable.
- **Suggestions**. Deterministic rules use your logs. Smoking comparisons require four logged days in each of two complete seven-day periods. Walking increases require exceeding the target in both periods with three or more recorded days in each. Review, adjust, dismiss or turn off suggestions. No model calls are involved.

See the [product plan and comparison with other trackers](docs/product-plan.md) for the design rationale, reference links and remaining work.

## Progression and approval

Open **Progress → Exercise consistency**. The two seven-day windows end yesterday in the account time zone. A review opens when at least 80% of scheduled sessions for **each activity** were completed in **both** windows. A missing record gives no credit. Scheduled rest days are excluded. A recorded short walk adds minutes but does not count as a full session. Imported daily walking totals cannot establish completion of specific sessions.

Choose to extend evening walks by one or two minutes, add one weekly strength day (up to two suggested days), or hold for seven days. Pick a day or duration, inspect the before and after values and confirm. Changing the exercise schedule starts a new 14-day window. The weekly walking target remains separate. The thresholds are app defaults for comparing logs. They cannot determine medical readiness. The [CDC activity guidance](https://www.cdc.gov/physical-activity-basics/overcoming-barriers/) gives general context.

**Today → Customize** previews routine edits before approval. The server rejects stale updates from other tabs. Device switches are independent of the routine and take effect immediately.

## Medication records

Add the schedule from a prescription, one slot per time, with weekdays, first day and optional last day. Today's scheduled slots show the recorded status. A blank entry means unlogged. Choose Taken with the actual local date and time, or Missed. For an after-midnight entry, open the scheduled date in **Progress → Medication history**, enter the actual time and confirm the link. A record is unique to the account, scheduled day and slot. Edits replace that record. Removing a slot retains previous logs. No automatic dose assumptions, XP or medication advice. See [MedlinePlus on medication questions](https://medlineplus.gov/ency/patientinstructions/000535.htm).

## Notifications

1. Under **Customize**, choose the activities, local times, weekdays and quiet hours. A medication slot can create a matching reminder. Review and approve your edits.
2. Choose **Enable notifications** on **Today**, then allow access in your browser. **Not now** hides the prompt for this account on this browser. You can enable or test notifications later under **Customize → This device**. If Chrome shows a bell beside the address, [use it to respond](https://support.google.com/chrome/answer/3220216). Permission leaves the schedule unchanged. The device shows whether background delivery or open-tab delivery is available. All reminders use generic text. Completed checks, logged doses, unscheduled days and quiet hours are skipped.
3. Leave the server running for background delivery. The local development server generates a VAPID key pair in the ignored data directory on first enrollment. Hosted servers need a stable pair from `npx web-push generate-vapid-keys`. Set `NUXT_VAPID_PUBLIC`, `NUXT_VAPID_PRIVATE` and a contact URL or mailto URI in `NUXT_VAPID_SUBJECT` privately. Do not commit these values.
4. The Node server checks the schedule every minute. On Netlify, the scheduled function uses the deployed URL and requires the same `NUXT_REMINDER_SECRET` of at least 32 random characters in the function and server environments. Use `MIRACKER_EXTERNAL_SCHEDULER=1` to turn off the Node timer when using another scheduler. A scheduled HTTP request must use POST, a matching Origin, JSON body, the x-miracker header set to 1 and bearer authentication on /api/push/dispatch.

Delivery depends on permission, network, operating system, active session and server availability. Use a separate alarm for time-critical reminders. The browser's [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) handles delivery when the tab is closed.

## Offline access

Enable **Customize → This device → Enable offline** on a private device while connected. The service worker caches the public application shell. An account-specific copy of the health records and pending edits lives in IndexedDB on that browser profile, accessible to anyone using it. The service worker does not cache API responses. Clearing browser storage can lose unsynced entries.

Reopen the app offline to browse your saved records and log routine activities, elapsed walks, counters, optional practices, meal swaps, doses and manual readings. Reopen online or reconnect with the app open to sync. The server checks ownership and previous values. If two versions differ, review them before replacing a value. Conflicting imported or manual readings require a separate correction. Authentication, profile edits, exercise approvals and CSV imports require a connection. Sync before signing out or removing offline data.

## Connect the providers

Copy [`.env.example`](.env.example) to a local `.env` if it does not exist. Restart Nuxt after changing it. For hosting, configure the same values in the site's runtime environment. Keep database tokens, real CSVs and private health documents out of version control and the public directory.

### Dedicated Turso database

Create an empty database called `miracker` under the intended Turso account or organization. With the [Turso CLI](https://docs.turso.tech/cli/db/create), run `turso db create miracker` after signing in. Use a token scoped to that database. The [Turso TypeScript client](https://docs.turso.tech/sdk/ts/reference) creates the tables and indexes at first connection.

| Setting | Value |
| --- | --- |
| `NUXT_MIRACKER_DB_URL` | Dedicated URL such as `libsql://miracker-yourorg.aws-ap-south-1.turso.io` |
| `NUXT_MIRACKER_DB_TOKEN` | Private database token with read and write access |
| `NUXT_PUBLIC_GOOGLE_CLIENT_ID` | Google web client ID, which can be public |

The server rejects incomplete credentials, unrelated database names and other application tables. Production requires hosted storage. The local database remains separate when switching providers. There is no automatic data migration.

### Google signup and sign-in

Create a **Web application** client in [Google Cloud](https://console.cloud.google.com/auth/clients). Configure the consent screen, test audience if needed, and authorized JavaScript origins for `http://localhost`, `http://localhost:3000` and the exact HTTPS deployment origin. See [Google’s client setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

The signup page renders Google's button once a client ID is present. The JavaScript popup flow needs no client secret. The server [verifies the ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) and checks the one-use challenge and verified email before starting a session. An existing password account and a new Google identity with the same email remain separate sign-in methods. The app rejects this collision and asks for the original method.

## CSV format

Start with the [blank template](public/miracker-template.csv) or inspect the [fictional example](public/miracker-example.csv). Use UTF-8, a comma delimiter, a header and up to 500 observations per file, with a 1 MB file limit.

- Supply a date as YYYY-MM-DD and a value for each completed row. Lab results also accept YYYY-MM when the day is unknown. Leave unused template rows blank. Numeric zero counts as a recorded value where supported.
- Keep the template category, metric and unit together. Use individual rows for different dates and cuisines. Quote text containing commas.
- Use the optional reference columns for ranges printed on a lab report. Miracker stores and displays them without interpreting results.
- Review the file in the browser, deselect unwanted rows and confirm the import. Only selected records reach the server. It validates them again and saves them in a single transaction.
- A date, metric and context identify a reading. Cuisine uses the cuisine name in place of context. Duplicate and conflicting entries are skipped. Use **Health → Import CSV → Import history → Undo** to remove a specific batch. A manual entry is independent of any import.

## Development and verification

Nuxt 4, Vue 3, Tailwind CSS 4 with Vite, Nitro server routes, bcryptjs and libSQL. The Netlify configuration builds the Nuxt app with Node 24. The server APIs are required.

```sh
npm run typecheck
npm test
npm run build
npm run test:api
npm run test:browser
```

The Chrome tests use an isolated browser profile, simulated push delivery and disposable test accounts. Install Google Chrome for these checks. The API suite runs the production build in disposable directories with independent local databases. It checks account boundaries, sign-in and logout, onboarding, check-ins, imports and undo. It also checks Google challenge rejection and production database guards. Test successful Google sign-in and remote persistence separately with the configured providers.

## Before a public launch

This is a development build. Email addresses on password accounts are unverified. Email verification, password recovery, full account deletion, and backup and restore are outstanding. Validate the hosted configuration, privacy controls and recovery procedures before using real health information.

## Product direction

The following describes the broader plan, including capabilities beyond the current build.

## One routine, many uses

Someone tracking sleep and movement might want a bedtime check-in and a weekly walking goal. Someone preparing for a checkup might want a medication log, a place for measurements, and a list of questions. Both should be able to use the same app without seeing features they don't need.

Plans can run for a fixed number of weeks or continue indefinitely. There is no required condition, diet, medication, location, or start date.

## The daily experience

1. **Set up a plan.** Start from a blank routine or edit a template. Choose activities, times, units, rest days, and optional reminders.
2. **Open Today.** See the next activity, what was already logged, and anything still unanswered. Record an activity in a few taps.
3. **Pick up where you left off.** After time away, return to today's routine immediately. Earlier entries stay editable without requiring a catch-up session.
4. **Review the week.** Compare recorded activity with personal goals, leave a short reflection, and adjust the next week without rewriting past goals.

## Proposed screens

| Screen | Purpose | Example actions |
| --- | --- | --- |
| Today | Follow today's routine | Log a walk, record sleep, or check when a dose was logged |
| Plan | Customize the schedule | Add a recurring habit, rotate meals, or choose rest days |
| Progress | Understand changes over time | Review weekly totals and dated measurements with units |
| Visits | Prepare for follow-ups | Collect questions, track appointments, or preview a summary |

### Example of a flexible plan

| Activity | Schedule | What gets recorded |
| --- | --- | --- |
| Morning check-in | Daily | Hours slept |
| Walk | Monday, Wednesday, Friday | Minutes walked |
| Meal planning | Sunday | Done or skipped |
| Weekly review | Sunday evening | One change for next week |

If Friday's walk is left blank, the weekly review shows two recorded walks out of three scheduled. It doesn't invent a zero-minute walk. Saturday stays a rest day even if the user chooses to log a walk.

## Roadmap

- **Core routine** — Custom schedules, daily check-ins, offline history, and edits to previous days.
- **Weekly review** — Personal targets, optional measurements, trends, and reflections. Preserve history after a plan ends.
- **Optional health tools** — Medication logging, lab results, appointment notes, and a user-selected summary for visits.

For medication logging, keep the scheduled dose separate from the actual time recorded. Ask before linking an after-midnight entry to the previous day. Prevent duplicate entries and never treat a reminder as confirmation.

## Longer-term privacy goals

- Start with an empty profile and store records on the device by default. Explain how clearing local storage affects history.
- Keep reminders optional and discreet. Let users preview imports and exports, create a backup, restore it, and delete their data.
- Avoid third-party analytics and automatic sharing. Use fictional examples in documentation, tests, and demos.
- Support recordkeeping and clinician-provided instructions. Diagnosis, treatment recommendations, and medication changes are outside the product's scope.

## Future account-free milestone

A user can create a routine, log a day offline, reopen the app, correct an earlier entry, and review a week that includes both rest days and missing entries. This flow should work without an account or any medical history.

## Public pages and private support

The homepage includes an interactive example with fictional data. The public paths are [privacy](https://miracker.vercel.app/privacy), [terms](https://miracker.vercel.app/terms) and [support](https://miracker.vercel.app/support). The sign-in and registration links use `/#login` and `/#signup`. Server-rendered public pages contain no account data.

Support messages are stored in the dedicated Turso database. There is no public inbox, automatic reply or email forwarding. Check the inbox regularly from a trusted terminal with the project's private `.env` configured.

- `npm run support` lists request IDs, timestamps and topics.
- `npm run support -- read <id>` displays one sender and message. Treat message contents as untrusted text. Reply privately and verify account ownership separately before taking action.
- `npm run support -- close <id> --confirm` permanently removes that support message. It leaves the account intact.
