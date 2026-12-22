# Miracker

Miracker is a proposed mobile-first app for turning a personal health plan into a daily routine. People choose what to track, see what's coming up, and review their progress over time.

**Project status** — Product planning. This repository contains documentation only. There is no app to install or run yet.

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

## First release

- **Core routine** — Custom schedules, daily check-ins, offline history, and edits to previous days.
- **Weekly review** — Personal targets, optional measurements, trends, and reflections. Preserve history after a plan ends.
- **Optional health tools** — Medication logging, lab results, appointment notes, and a user-selected summary for visits.

For medication logging, keep the scheduled dose separate from the actual time recorded. Ask before linking an after-midnight entry to the previous day. Prevent duplicate entries and never treat a reminder as confirmation.

## Privacy and scope

- Start with an empty profile and store records on the device by default. Explain how clearing local storage affects history.
- Keep reminders optional and discreet. Let users preview imports and exports, create a backup, restore it, and delete their data.
- Avoid third-party analytics and automatic sharing. Use fictional examples in documentation, tests, and demos.
- Support recordkeeping and clinician-provided instructions. Diagnosis, treatment recommendations, and medication changes are outside the product's scope.

## First milestone

A user can create a routine, log a day offline, reopen the app, correct an earlier entry, and review a week that includes both rest days and missing entries. This flow should work without an account or any medical history.
