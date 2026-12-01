/**
 * The screenshots in README.md / README.en.md: lessons, labs, the 3D views and the teardown boards.
 *
 *   node scripts/readme-shots.mjs            # all of them, into docs/images/
 *   node scripts/readme-shots.mjs board-uno  # just the ones whose name contains this
 *
 * Needs the dev server (npm run dev, port 5273; or set SHOTS_DEV_URL). Uses the installed Chrome through
 * playwright-core, light theme, reduced motion (so the 3D camera and animations settle at once), 2× pixels.
 * Each shot crops to one lab, or keeps the window for whole pages.
 */
import { chromium } from "playwright-core"

const base = process.env.SHOTS_DEV_URL ?? "http://localhost:5273"
const only = process.argv[2]
const out = (name) => new URL(`../docs/images/${name}.png`, import.meta.url).pathname

/** Set a range input the way a drag would. */
async function slide(lab, nth, value) {
  await lab.locator("input[type=range]").nth(nth).evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v))
    el.dispatchEvent(new Event("input", { bubbles: true }))
  }, value)
}

/** Switch a lab to its 3D view and wait until the canvas has drawn. */
async function solid(page, lab, label = "立体") {
  await lab.getByRole("radio", { name: label, exact: true }).click()
  await lab.locator("canvas").waitFor()
  await page.waitForTimeout(1500)
}

const lab = (page, title) => page.locator("[data-lab]", { hasText: title }).first()

const SHOTS = [
  {
    name: "lesson-page",
    path: "/learn/basics/ohms-law",
    size: { width: 1280, height: 860 },
    async shoot(page) {
      await page.waitForTimeout(800)
      return page
    },
  },
  {
    name: "lab-rc-filter",
    path: "/learn/ac-signals/rc-filters",
    // taller than the usual window: an element bigger than the viewport comes out partly blank
    size: { width: 1100, height: 1500 },
    async shoot(page) {
      return lab(page, "RC 滤波器实验台")
    },
  },
  {
    name: "solid-antenna",
    path: "/learn/rf/antennas",
    async shoot(page) {
      const l = lab(page, "偶极子的电流与方向图")
      await solid(page, l)
      await l.getByRole("button", { name: "1.25 λ" }).click()
      await page.waitForTimeout(600)
      return l
    },
  },
  {
    name: "solid-spectrum",
    path: "/learn/ac-signals/spectrum",
    async shoot(page) {
      const l = lab(page, "用正弦波拼出一个波形")
      await solid(page, l)
      await slide(l, 0, 11)
      await page.waitForTimeout(600)
      return l
    },
  },
  {
    name: "solid-em-wave",
    path: "/learn/rf/em-waves",
    async shoot(page) {
      const l = lab(page, "电磁波长什么样")
      await solid(page, l)
      return l
    },
  },
  {
    name: "solid-return-path",
    path: "/learn/design/layout-emc",
    async shoot(page) {
      const l = lab(page, "回流电流走哪条路")
      await solid(page, l)
      await slide(l, 0, 1e8)
      await l.getByRole("switch").click()
      await page.waitForTimeout(600)
      return l
    },
  },
  {
    name: "board-uno",
    path: "/learn/boards/arduino-uno",
    async shoot(page) {
      const l = lab(page, "整块板子")
      await solid(page, l)
      await l.getByRole("button", { name: "电源", exact: true }).click()
      await page.waitForTimeout(1500)
      return l
    },
  },
  {
    name: "board-pico",
    path: "/learn/boards/raspberry-pi-pico",
    async shoot(page) {
      const l = lab(page, "整块板子")
      await solid(page, l)
      await l.getByRole("button", { name: "电源", exact: true }).click()
      await page.waitForTimeout(1500)
      return l
    },
  },
  {
    name: "board-esp32",
    path: "/learn/boards/esp32-devkitc",
    async shoot(page) {
      const l = lab(page, "整块板子")
      await solid(page, l)
      return l
    },
  },
  {
    name: "teardown-walk",
    path: "/learn/boards/arduino-uno",
    async shoot(page) {
      const l = lab(page, "电源：两路汇到一条 +5V")
      await l.scrollIntoViewIfNeeded()
      for (let i = 0; i < 2; i++) await l.getByRole("button", { name: "下一步" }).click()
      await page.waitForTimeout(500)
      return l
    },
  },
  {
    name: "tools",
    path: "/tools/led",
    ready: "main input",
    size: { width: 1280, height: 760 },
    async shoot(page) {
      await page.waitForTimeout(800)
      return page
    },
  },
  {
    name: "lab-mobile",
    path: "/learn/basics/ohms-law",
    size: { width: 390, height: 844 },
    mobile: true,
    async shoot(page) {
      // the docked controls keep the card "moving" for Playwright's stability check: scroll by hand
      await lab(page, "欧姆定律实验台").evaluate((el) => {
        el.scrollIntoView({ block: "start" })
        window.scrollBy(0, -70)
      })
      await page.waitForTimeout(800)
      return page
    },
  },
]

const browser = await chromium.launch({ channel: "chrome" })
try {
  for (const shot of SHOTS) {
    if (only && !shot.name.includes(only)) continue
    const page = await browser.newPage({
      viewport: shot.size ?? { width: 1100, height: 900 },
      deviceScaleFactor: 2,
      // a Chinese reader: otherwise the site offers the English edition in a toast over the shot
      locale: "zh-CN",
      colorScheme: "light",
      reducedMotion: "reduce",
      isMobile: !!shot.mobile,
      hasTouch: !!shot.mobile,
    })
    await page.goto(`${base}${shot.path}`)
    await page.locator(shot.ready ?? "[data-lab]").first().waitFor()
    const target = await shot.shoot(page)
    if (target === page) await page.screenshot({ path: out(shot.name) })
    else {
      await target.scrollIntoViewIfNeeded()
      await target.screenshot({ path: out(shot.name) })
    }
    console.log(`docs/images/${shot.name}.png`)
    await page.close()
  }
} finally {
  await browser.close()
}
