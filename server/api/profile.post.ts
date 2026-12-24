import { validProfile, entry, dayIn, problem, keyFor } from '#shared/health'
import { scheduleIssue, exerciseSummary } from '#shared/routine'
import { validPreferences } from '#shared/preferences'
export default defineEventHandler(async (event) => {
  const { id, profile, profileText } = await account(event)
  const body = await readBody(event)
  if (!validProfile(body) || (body.prefs !== undefined && !validPreferences(body.prefs)))
    badInput('Check your routine and preferences.')
  if (profile && (body.confirmed !== true || JSON.stringify(body.previous) !== JSON.stringify(profile)))
    throw createError({
      statusCode: 409,
      statusMessage: 'Review your latest routine and confirm before saving.',
    })
  const {
    zone,
    goal,
    tracks,
    target,
    eveningMinutes,
    eveningDays,
    prefs = profile?.prefs,
    medicines = profile?.medicines,
    alerts = profile?.alerts,
  } = body
  const strengthDays = tracks.includes('Strength training') ? body.strengthDays : undefined
  const next = {
    zone,
    goal,
    tracks,
    target,
    eveningMinutes,
    eveningDays,
    prefs,
    medicines,
    alerts,
    strengthDays,
    trainingSince: profile?.trainingSince,
  }
  const issue = scheduleIssue(next)
  if (issue) badInput(issue)
  if (profile && (exerciseSummary(profile) !== exerciseSummary(next) || profile.zone !== zone))
    next.trainingSince = dayIn(zone)
  const statements = [
    {
      sql: 'UPDATE miracker_users SET profile=? WHERE id=? AND profile IS ?',
      args: [JSON.stringify(next), id, profileText],
    },
  ]
  if (body.measurements) {
    if (!prefs?.bmi) badInput('Enable adult BMI first.')
    for (const key of ['height', 'weight']) {
      const raw = body.measurements[key]
      if (raw === '' || raw === undefined) continue
      const row = entry(key, dayIn(zone), String(raw))
      const issue = problem(row, row.date)
      if (issue) badInput(issue)
      statements.push({
        sql: 'INSERT INTO miracker_entries(owner,entry_key,record,created) SELECT ?,?,?,? WHERE changes()=1',
        args: [id, keyFor(row), JSON.stringify(row), String(Date.now())],
      })
    }
  }
  const db = await database()
  try {
    const [saved] = await db.batch(statements, 'write')
    if (!saved?.rowsAffected)
      throw createError({ statusCode: 409, statusMessage: 'Your routine changed. Reopen settings.' })
  } catch (e) {
    if (String(e).includes('UNIQUE constraint'))
      badInput('A reading for today already exists. Leave that field blank to keep it.')
    throw e
  }
  return { ok: true }
})
