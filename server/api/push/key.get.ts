export default defineEventHandler(async (event) => {
  await account(event)
  const keys = pushKeys(true)
  return { key: keys?.publicKey ?? null }
})
