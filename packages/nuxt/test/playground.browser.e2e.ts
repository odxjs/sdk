import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { chromium } from 'playwright-core'
import { expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const nuxt = join(dirname(require.resolve('nuxt/package.json')), 'bin', 'nuxt.mjs')
const root = fileURLToPath(new URL('../../..', import.meta.url))
const RE_READY_ORIGIN = /Ready in[^\n]*(http:\/\/(?:localhost|127\.0\.0\.1):\d+)/u

function waitForPlayground(child: ChildProcessWithoutNullStreams): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = ''
    const timeout = setTimeout(() => reject(new Error('SDK Playground did not start within 60 seconds.')), 60_000)
    child.once('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.once('exit', (code) => {
      clearTimeout(timeout)
      reject(new Error(`SDK Playground exited before readiness (code ${code}).`))
    })
    child.stdout.on('data', (chunk) => {
      output = (output + stripVTControlCharacters(chunk.toString())).slice(-2048)
      const match = RE_READY_ORIGIN.exec(output)
      if (match) {
        clearTimeout(timeout)
        resolve(match[1]!)
      }
    })
    child.stderr.resume()
  })
}

it('queries SDK fixtures and keeps product changes visible in the filtered list', async () => {
  // Use the actual workspace dev server so Nitro resolves the fixture files
  // just as it does for someone running the documented Playground.
  const host = spawn(process.execPath, [nuxt, 'dev', 'playground', '--no-fork', '--host', '127.0.0.1', '--port', '0'], {
    cwd: root,
    env: { ...process.env, NODE_ENV: 'development', ODX_PLAYGROUND_NORTHWIND: '0' },
  })
  try {
    const origin = await waitForPlayground(host)
    const url = (path: string): string => new URL(path, origin).href
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
    try {
      const page = await browser.newPage()
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url('/'), { waitUntil: 'networkidle' })

      const config = await page.request.get(url('/__odx__/config'))
      expect(config.ok()).toBe(true)
      const services: { name: string }[] = (await config.json()).services
      expect(services.map(service => service.name).sort()).toEqual(['V2Service', 'V4Service'])

      const [products] = await Promise.all([
        page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/v2/Products')
          && response.request().method() === 'GET'),
        page.getByRole('button', { name: 'Execute Fetch', exact: true }).click(),
      ])
      expect(products.ok(), await products.text()).toBe(true)
      await page.getByText('Notebook Professional 17', { exact: true }).waitFor()
      expect(await page.getByText('Notebook Basic 15', { exact: true }).count()).toBe(0)

      await page.getByRole('button', { name: 'Create Product', exact: true }).click()
      await page.getByRole('button', { name: 'Edit New Product', exact: true }).click()
      const remove = page.getByRole('button', { name: 'Delete Updated Product (Edited)', exact: true })
      await remove.click()
      await remove.waitFor({ state: 'hidden' })
      await page.getByText('Notebook Professional 17', { exact: true }).waitFor()
      expect(await remove.count()).toBe(0)

      const logs = await page.request.get(url('/__odx__/logs'))
      expect(logs.ok()).toBe(true)
      expect(await logs.text()).toContain('Products')
      expect(errors).toEqual([])
    }
    finally {
      await browser.close()
    }
  }
  finally {
    if (host.pid !== undefined && host.exitCode === null && host.signalCode === null) {
      const stopped = once(host, 'exit')
      host.kill()
      await Promise.race([stopped, delay(5000, undefined, { ref: false })])
      if (host.exitCode === null && host.signalCode === null)
        host.kill('SIGKILL')
      await stopped
    }
  }
})
