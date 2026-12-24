// Goal reviews only change the walking target. Never overwrite preferences
// that might have changed in another tab since the suggestion was shown.
export default defineEventHandler(async (event) => {
  const { id, profile } = await account(event)
  const { target, previous, confirmed } = (await readBody(event)) ?? {}
  if (
    confirmed !== true ||
    !profile ||
    !Number.isInteger(target) ||
    target < 1 ||
    target > 10080 ||
    !Number.isInteger(previous)
  )
    badInput('Choose a weekly walking goal from 1 to 10,080 minutes.')
  const db = await database()
  const result = await db.execute({
    sql: "UPDATE miracker_users SET profile=json_set(profile,'$.target',CAST(? AS INTEGER)) WHERE id=? AND json_extract(profile,'$.target')=?",
    args: [target, id, previous],
  })
  if (!result.rowsAffected)
    throw createError({ statusCode: 409, statusMessage: 'Your goal changed. Review the new goal first.' })
  return { ok: true }
})
