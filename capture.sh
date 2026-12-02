#!/usr/bin/env bash
set -Eeuo pipefail

run_timed() {
  /usr/bin/time -p "$@"
}

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR for screenshot output.}"
run_timed mkdir -p "$CAPTURE_DIR"

# Use the worker's preinstalled Playwright browser. The Node script captures
# both viewports before returning a render-defect status, so evidence is kept.
run_timed node --input-type=module - <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
mkdirSync(output, { recursive: true })
const transient = error => Object.assign(error, { exitCode: 75 })
let browser
let defect = false
try {
  try {
    browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 })
  } catch (error) {
    throw transient(error)
  }

  for (const [name, width, height, mobile] of [
    ['desktop', 1440, 900, false],
    ['mobile', 390, 844, true],
  ]) {
    let page
    try {
      page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
      page.setDefaultTimeout(30000)
    } catch (error) {
      throw transient(error)
    }

    const pageErrors = []
    const badResponses = []
    page.on('pageerror', error => {
      pageErrors.push(error.message)
      console.error(`[${name}] page error: ${error.message}`)
    })
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        badResponses.push(`HTTP ${response.status()}: ${response.url()}`)
      }
    })

    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      await page.close().catch(() => {})
      throw transient(error)
    }
    if (!response?.ok()) {
      await page.close().catch(() => {})
      const status = response?.status()
      const temporary = !status || [408, 429, 500, 502, 503, 504].includes(status)
      throw Object.assign(new Error(`HTTP ${status ?? 'navigation failure'} loading ${url}`), { exitCode: temporary ? 75 : 1 })
    }

    try {
      await page.locator('#game').waitFor({ state: 'visible', timeout: 30000 })
      await page.waitForTimeout(1200)
      await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 })
      const rendered = await page.locator('#game canvas').evaluateAll(nodes => nodes.some(canvas => canvas.width > 0 && canvas.height > 0))
      if (!rendered) {
        defect = true
        console.error(`[${name}] no rendered game canvas found`)
      }
      if (pageErrors.length || badResponses.length) {
        defect = true
        for (const message of badResponses) console.error(`[${name}] ${message}`)
      }
    } catch (error) {
      if (error.name === 'TimeoutError') {
        defect = true
        console.error(`[${name}] rendered content did not become ready: ${error.message}`)
      } else {
        await page.close().catch(() => {})
        throw error
      }
    }
    await page.close()
    console.log(`Captured ${name}: ${join(output, `final-${name}.png`)}`)
  }
} catch (error) {
  console.error(error)
  process.exitCode = error.exitCode || 1
} finally {
  try { await browser?.close() } catch (error) {
    console.error(error)
    process.exitCode ||= 75
  }
}
if (defect) process.exitCode ||= 1
NODE
