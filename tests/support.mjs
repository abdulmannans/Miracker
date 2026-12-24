import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, cp, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'node:net'

// Run only against a new scratch directory and an explicit environment.
export async function start(t, opts = {}) {
  const portProbe = createServer().listen(0, '127.0.0.1')
  await once(portProbe, 'listening')
  const { port } = portProbe.address()
  await new Promise((resolve) => portProbe.close(resolve))
  const dev = process.env.MIRACKER_TEST_DEV === '1'
  const dir = dev ? resolve('.cache') : tmpdir()
  if (dev) await mkdir(dir, { recursive: true })
  const cwd = await mkdtemp(join(dir, 'miracker-api-'))
  const origin = 'http://127.0.0.1:' + port
  if (dev) {
    for (const name of [
      'app',
      'shared',
      'server',
      'public',
      'nuxt.config.ts',
      'package.json',
      'tsconfig.json',
    ])
      await cp(resolve(name), join(cwd, name), { recursive: true })
    await cp(resolve('node_modules'), join(cwd, 'node_modules'), {
      recursive: true,
      verbatimSymlinks: true,
      filter: (f) => !f.includes('node_modules/.cache/'),
    })
  }
  const proc = spawn(
    process.execPath,
    dev
      ? [
          join(cwd, 'node_modules/nuxt/bin/nuxt.mjs'),
          'dev',
          '--no-fork',
          '--host',
          '127.0.0.1',
          '--port',
          String(port),
        ]
      : [resolve('.output/server/index.mjs')],
    {
      cwd,
      env: {
        NODE_ENV: dev ? 'development' : 'production',
        NUXT_TELEMETRY_DISABLED: '1',
        PATH: process.env.PATH,
        HOST: '127.0.0.1',
        PORT: String(port),
        MIRACKER_LOCAL: '1',
        ...opts,
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  )
  t.after(async () => {
    if (proc.exitCode === null && proc.signalCode === null) {
      const exited = once(proc, 'exit')
      proc.kill()
      await exited
    }
    await rm(cwd, { recursive: true, force: true })
  })
  const [msg] = await once(proc.stdout, 'data', { signal: AbortSignal.timeout(10000) })
  if (dev) {
    for (let n = 0; n < 50; n++) {
      try {
        const res = await fetch(origin + '/api/me')
        if (res.status === 401) break
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  } else assert.match(String(msg), /Listening/)
  const api = async (path, body, cookie = '', expected = 200, headers = {}) => {
    const result = await fetch(origin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin, cookie, 'x-miracker': '1', 'content-type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await result.json()
    assert.equal(result.status, expected, path + ' ' + result.status + ' ' + (data?.statusMessage ?? ''))
    const cookies = result.headers.getSetCookie()
    return { data, cookie: cookies.at(-1)?.split(';')[0], headers: result.headers }
  }
  return Object.assign(api, { origin })
}
