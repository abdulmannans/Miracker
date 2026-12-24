export default defineNitroPlugin((nitro) => {
  if (process.env.NETLIFY || process.env.MIRACKER_EXTERNAL_SCHEDULER === '1') return
  let last = -1
  const tick = async () => {
    const minute = Math.floor(Date.now() / 60000)
    if (last === minute) return
    last = minute
    try {
      await dispatchReminders()
    } catch {
      console.warn('Miracker reminder check unavailable.')
    }
  }
  const timer = setInterval(tick, 15000)
  timer.unref()
  nitro.hooks.hook('close', () => {
    clearInterval(timer)
  })
})
