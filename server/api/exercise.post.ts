import { approvedPlan, exerciseSummary } from '#shared/routine'
import { dayIn } from '#shared/health'
export default defineEventHandler(async (event) => {
  const auth = await account(event)
  const state = await accountState(event, auth)
  const body = await readBody(event)
  const profile = state.profile
  if (!profile || body?.confirmed !== true || !body.choice) badInput('Confirm this review before saving.')
  const day = dayIn(profile.zone)
  const before = JSON.stringify(profile)
  const next = approvedPlan(state, day, body.choice)
  if (!next || body.day !== day || JSON.stringify(body.previous) !== before)
    throw createError({
      statusCode: 409,
      statusMessage: 'Your plan or consistency changed. Review it again.',
    })
  const review = {
    action: body.choice.action,
    before: exerciseSummary(profile),
    after: exerciseSummary(next),
  }
  const db = await database()
  const [result] = await db.batch(
    [
      {
        sql: "INSERT INTO miracker_daily SELECT ?,?,'exercise-review',?,? WHERE EXISTS (SELECT 1 FROM miracker_users WHERE id=? AND profile=?) ON CONFLICT DO NOTHING",
        args: [state.scope!, day, JSON.stringify(review), Date.now(), state.scope!, auth.profileText],
      },
      {
        sql: 'UPDATE miracker_users SET profile=? WHERE id=? AND changes()=1',
        args: [JSON.stringify(next), state.scope!],
      },
    ],
    'write',
  )
  if (!result?.rowsAffected)
    throw createError({ statusCode: 409, statusMessage: 'Already reviewed or changed. Refresh your plan.' })
  return { ok: true }
})
