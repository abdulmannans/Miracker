# Miracker daily use plan

The home screen should answer “What can I do next?” Someone who only wants meal ideas and a walk timer should be able to use the app without entering any health readings.

## Where each action belongs

| Place | Decisions and behavior |
| --- | --- |
| Setup and account settings | Pick routines, days, goals, meal preferences, exclusions, optional body measurements and optional faith practices. Explain what will be stored before saving. Existing members can open the same controls without restarting. |
| Today | Show the daily checklist and walking time. Keep recipes, timers, counters and optional practices next to their corresponding actions. Show one useful suggestion at a time. Never show lab results here. |
| Health | Show one compact card per measured metric. Open a card for dated values, units and the supplied reference range. Put Add reading and Import CSV at the top. Use dialogs with keyboard support and preserve the current screen after saving. |
| Progress | Retain levels, streaks and milestones. Include dated activity and smoking summaries, with the number of days actually recorded. Use comparable periods. |
| FAQ | Explain measurements, acronyms, scoring, exclusions, prayer labels and how each suggestion is chosen. Give users links to primary sources and an explicit way back. |

## What existing products do well

| Product | What to apply in Miracker |
| --- | --- |
| [Apple Health](https://support.apple.com/en-us/104997) lets people choose pinned categories. | Put measurements in Health and let people choose the cards they see first. |
| [Eat This Much](https://help.eatthismuch.com/help/how-do-i-exclude-gluten-dairy-or-other-foods-i-dont-like-slash-want-to-avoid) filters recipes by ingredients, including custom terms. | Apply exclusions before choosing, swapping or restoring a meal. Never relax exclusions to fill an empty slot. |
| [Apple Watch](https://support.apple.com/en-ca/guide/watch/apdd16e8761a/watchos) supports workout controls. | Put pause, resume and finish next to the walk. Save actual time even if the goal changes later. |
| [quitSTART](https://smokefree.gov/quitstart-cdc) tracks triggers and provides support during cravings. | Offer a count, corrections and a nonjudgmental way to review when a craving happens. |
| [Muslim Pro](https://support.muslimpro.com/help/en/articles/how-to-use-the-fasting-tracker) separates a fast on a date from a running count. | Separate planned fasts and completed ones. Let users adjust lunar dates. Never infer practice from diet, name or region. |
| [Bearable](https://bearable.app/support/howto/how-to-find-correlations/) relates habits to recorded outcomes. | Show the period, inputs and missing days behind each observation. Avoid causal claims. |

## Rules that work without a language model

1. Keep suggestions stable for each local date. Only rank meals that satisfy the person's diet, selected cuisines and exclusions. Swaps must pass the same checks. Keep the ingredients, amounts, time and method available before cooking.
2. Distinguish a planned day from an actual check-in. An unrecorded day cannot be counted as smoke-free, a missed prayer or a failed walk. A timer reaching zero must still ask for confirmation.
3. Compare completed windows, not an unfinished day against yesterday. Show the number of days logged. With little evidence, suggest a small tracking action. With a pattern, show the exact evidence and an optional next step.
4. No automatic changes to treatment, fasting, exercise intensity or personal goals. A user can edit their routine. A suggestion must be easy to ignore. Do not deduct points for disclosing a cigarette, recording a lab result or skipping a faith practice.
5. If an adult chooses to enter height and weight, show the BMI calculation and inputs. Explain screening limits. Keep the card off Today. Avoid deriving a BMI from suggested goals or unconfirmed measurements.

## Release checks

- Sign in to an existing account, retain its entries and routine, add preferences, reload and return to Today.
- Test a dietary conflict, an excluded ingredient, no available meals, swaps, midnight and a return from background.
- Pause a walk, reload, finish it once, and compare weekly totals with the saved time. Repeat a save without duplicating XP.
- Test missing, zero and positive cigarette counts across two weeks. Confirm that other accounts cannot access a log.
- Enable and disable individual practices. Correct an entry and verify history. Test a scheduled fast on a different local day from UTC.
- Add a reading and preview a CSV using keyboard and touch. Verify a cancellation makes no change and an import is reversible.
- Check the monochrome layouts, select arrows, long units and help navigation on phone and desktop.

## Implemented daily tools

- Progress compares two weeks of scheduled sessions for each active exercise. People can approve, adjust or postpone a change. Short timers save actual time without advancing consistency.
- Medication records preserve scheduled day, time, dose label and actual time. Setup requires review, and a next-day record requires an explicit link in the editor.
- Per-device notification permission, per-item reminder schedules and quiet hours are separate controls. Push messages contain only a timestamp and use generic device text.
- Trusted devices can reopen offline. Check-ins, manual readings and dose records sync on return with account and conflict checks. See the [operating notes](../README.md).

## Subsequent improvements

- Extend the exercise review with user-defined activities and optional session notes.
- Add full account export, deletion and encrypted backup workflows.
- Custom recipes, shopping lists, favorites and pantry substitutions. Apply the same ingredient checks to every substitution.
- Configurable prayer-time calculation using a chosen method and location, plus local calendar overrides. Keep self-reported timing available.
- Add a user-selected visit summary for medication and lab history.
