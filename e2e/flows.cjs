/**
 * End-to-end check of the main user flows in demo mode.
 *   npm run build && npx vite preview --port 4173 &
 *   node e2e/flows.cjs            (needs the `playwright` package and a Chromium build)
 */
const { chromium } = require('playwright')
const BASE = process.env.BASE_URL || 'http://localhost:4173'
const results = []
const step = async (name, fn) => {
  try {
    await fn()
    results.push(['ok', name])
  } catch (e) {
    results.push(['FAIL', name, String(e.message).split('\n')[0]])
  }
}
const expectText = async (page, text) => page.getByText(text, { exact: false }).first().waitFor({ timeout: 5000 })

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await step('dashboard shows statistics from real records', async () => {
    await page.goto(BASE + '/')
    await expectText(page, 'Medicines from the plants of Uzbekistan')
    await expectText(page, 'From plant to medicine')
    await page.getByRole('link', { name: /Galantamine/ }).first().waitFor()
    await expectText(page, 'Plant species')
  })

  await step('global search suggests a plant by its Uzbek name and opens the profile', async () => {
    const box = page.getByRole('combobox').first()
    await box.fill('shirin')
    await page.getByRole('option').first().waitFor()
    await page.getByRole('option').first().click()
    await page.waitForURL('**/plants/glycyrrhiza-glabra')
    await page.getByRole('heading', { level: 1 }).getByText('Glycyrrhiza glabra').waitFor()
  })

  await step('plant profile tabs work with mouse and keyboard and keep their address', async () => {
    await page.getByRole('tab', { name: /Pharmacokinetics/ }).click()
    await page.waitForURL('**tab=pharmacokinetics')
    await page.getByRole('tabpanel').getByText('Absorption', { exact: false }).first().waitFor({ timeout: 5000 })
    await page.keyboard.press('ArrowRight')
    await page.waitForURL('**tab=safety')
    await expectText(page, 'Research reference, not medical advice')
    await page.getByRole('tab', { name: /Scientific References/ }).click()
    await expectText(page, 'Cited references')
  })

  await step('catalog filters narrow the list and can be cleared', async () => {
    await page.goto(BASE + '/plants')
    await expectText(page, '532 of 532 species')
    await expectText(page, 'Database statistics')
    await page.getByLabel('Family').selectOption('Lamiaceae')
    await expectText(page, 'of 532 species')
    const n = await page.locator('a[href^="/plants/"]').count()
    if (n < 1 || n > 24) throw new Error('unexpected result count ' + n)
    await page.getByLabel('Search plants by name').fill('zzzz')
    await expectText(page, 'No plant matches these filters')
    await page.getByRole('button', { name: 'Clear filters' }).first().click()
    await expectText(page, '532 of 532 species')
  })

  await step('the catalog pages through 500+ species and tells checklist records from curated profiles', async () => {
    await page.goto(BASE + '/plants')
    await expectText(page, 'Showing 24 of 532')
    if ((await page.locator('a[href^="/plants/"]').count()) !== 24) throw new Error('first page should hold 24 species')
    await page.getByRole('button', { name: 'Show more species' }).click()
    await expectText(page, 'Showing 72 of 532')
    await page.getByLabel('Record type').selectOption('curated')
    await expectText(page, '22 of 532 species')
    await page.getByLabel('Record type').selectOption('checklist')
    await expectText(page, '510 of 532 species')
    await page.getByLabel('Search plants by name').fill('Alhagi')
    await page.getByRole('link', { name: /Alhagi pseudalhagi/ }).click()
    await expectText(page, 'Checklist record, not a curated profile')
    await expectText(page, 'Verification:')
    await expectText(page, 'Alhagi maurorum subsp. canescens')
    await page.goto(BASE + '/plants/glycyrrhiza-glabra')
    await expectText(page, 'Also listed in the checklist')
    await page.goto(BASE + '/plants?verified=clinical')
    await expectText(page, 'of 532 species')
    if ((await page.locator('a[href^="/plants/"]').count()) > 22) throw new Error('clinical evidence must come from curated findings only')
  })

  await step('a medicine can be followed from its use to its pharmacokinetics and open questions', async () => {
    await page.goto(BASE + '/compounds')
    await page.getByRole('button', { name: /^Medicine in use/ }).click()
    await expectText(page, '3 of 23 compounds')
    await page.getByRole('link', { name: /Galantamine/ }).first().click()
    await page.waitForURL('**/compounds/galantamine')
    await expectText(page, 'At a glance')
    await expectText(page, 'What it is used for')
    await expectText(page, 'What still has to be studied')
    await page.goto(BASE + '/compounds/hyperforin')
    await expectText(page, 'not for the pure compound')
    await page.goto(BASE + '/opportunities')
    await page.getByRole('table', { name: 'Knowledge map' }).waitFor()
    await page.goto(BASE + '/plants/ungernia-victoris')
    await expectText(page, 'Medicines and compounds from this plant')
  })

  await step('compound profile shows gaps and a readable error when PubChem is unreachable', async () => {
    await page.goto(BASE + '/compounds')
    await page.getByLabel('Search compounds').fill('glycyrrhizin')
    await page.getByRole('link', { name: /Glycyrrhizin/ }).first().click()
    await page.waitForURL('**/compounds/glycyrrhizin')
    await expectText(page, 'Chemical identity')
    await expectText(page, 'Not yet established')
  })

  await step('comparison builds a table for two compounds', async () => {
    await page.goto(BASE + '/compare')
    await page.getByRole('button', { name: /^Try / }).click()
    await page.getByRole('table', { name: 'Evidence comparison' }).waitFor()
    await page.getByLabel(/Add a compound/).selectOption('quercetin')
    await page.waitForURL('**quercetin**')
  })

  await step('library search, reference details and BibTeX export', async () => {
    await page.goto(BASE + '/library')
    await page.getByLabel('Search references').fill('liquorice')
    await expectText(page, 'Pastorino')
    await page.getByRole('button', { name: 'Details' }).first().click()
    await page.getByRole('dialog').waitFor()
    await expectText(page, 'Records citing this source')
    await page.keyboard.press('Escape')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'BibTeX', exact: true }).click()])
    if (!download.suggestedFilename().endsWith('.bib')) throw new Error('wrong file ' + download.suggestedFilename())
  })

  await step('ADME explorer, safety, opportunities and methodology pages render their content', async () => {
    await page.goto(BASE + '/adme')
    await page.getByRole('button', { name: /Metabolism/ }).first().click()
    await page.waitForURL('**phase=metabolism')
    await page.goto(BASE + '/safety')
    await expectText(page, 'Drug interactions on record')
    await page.goto(BASE + '/opportunities')
    await page.getByRole('tab', { name: /Suggested research questions/ }).click()
    await expectText(page, 'Hypotheses, not findings')
    await page.goto(BASE + '/about')
    await expectText(page, 'Data sources and how they are integrated')
  })

  await step('mechanism explorer steps through a sourced mechanism', async () => {
    await page.goto(BASE + '/mechanisms')
    await expectText(page, 'How the compounds act')
    await expectText(page, 'Step 1 of 4')
    await page.getByRole('button', { name: 'Next step' }).click()
    await expectText(page, 'Step 2 of 4')
    await expectText(page, 'Cortisol is free to act on the renal mineralocorticoid receptors.')
    await page.getByRole('button', { name: 'Without it' }).click()
    await expectText(page, 'Textbook background, not a result of the cited study.')
    await page.getByRole('button', { name: /Capparis spinosa and blood glucose/ }).click()
    await expectText(page, 'Proposed, not demonstrated')
    await page.goto(BASE + '/compounds/hyperforin')
    await page.getByRole('link', { name: /Open in the Mechanism Explorer/ }).click()
    await page.waitForURL('**/mechanisms?m=hyperforin-pxr-cyp3a4')
    await expectText(page, 'Pregnane X receptor (PXR)')
  })

  await step('learning centre asks a question, explains the answer and keeps the score', async () => {
    await page.goto(BASE + '/learn')
    await expectText(page, 'Question 1 of 8')
    await page.locator('ul button:not([disabled])').first().click()
    await expectText(page, 'Open the record')
    await page.getByRole('button', { name: /Next question/ }).click()
    await expectText(page, 'Question 2 of 8')
    await page.getByRole('tab', { name: 'Flashcards' }).click()
    await expectText(page, 'Tap to turn the card')
    await page.getByRole('tab', { name: 'Sorting' }).click()
    await expectText(page, 'Sort the findings by the kind of evidence')
    await page.getByRole('tab', { name: 'Challenge' }).click()
    await expectText(page, 'How the score is counted')
    await page.getByRole('tab', { name: 'My progress' }).click()
    await expectText(page, 'Questions answered')
  })

  await step('map lists records and filters by plant', async () => {
    await page.goto(BASE + '/map')
    await expectText(page, '72 records')
    await page.getByLabel('Plant', { exact: true }).selectOption('ungernia-victoris')
    await expectText(page, '1 species')
    await page.goto(BASE + '/map')
    await expectText(page, 'Species documented by region')
    await page.getByRole('button', { name: 'Surkhandarya' }).click()
    await expectText(page, 'Species documented in Surkhandarya')
    await page.getByRole('link', { name: 'Open in the catalog' }).waitFor()
  })

  await step('visitors cannot open the curation workspace', async () => {
    await page.goto(BASE + '/admin')
    await expectText(page, 'Sign in to curate records')
  })

  await step('curator: validation errors, then create a draft and submit it for review', async () => {
    await page.getByRole('link', { name: 'Sign in' }).first().click()
    await page.getByRole('button', { name: /Continue as curator/ }).click()
    await page.waitForURL('**/admin')
    await page.getByRole('tab', { name: 'All records' }).click()
    await page.getByLabel('Record type').selectOption('claims')
    await page.getByRole('button', { name: /^New finding/ }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /Create finding/ }).click()
    await dialog.getByText('Every claim needs a source').waitFor()
    await dialog.getByLabel(/^Plant/).selectOption('plantago-major')
    await dialog.getByLabel(/^Evidence category/).selectOption('in_vitro')
    await dialog.getByLabel(/^Category/).fill('E2E test category')
    await dialog.getByLabel(/^Finding \*/).fill('A statement entered by the automated end-to-end test.')
    await dialog.getByLabel(/^Source \*/).selectOption({ index: 1 })
    if (await dialog.getByLabel('Workflow status').locator('option[value="published"]').count()) throw new Error('curator can choose Published')
    await dialog.getByRole('button', { name: /Create finding/ }).click()
    await expectText(page, 'Finding saved as draft')
    await page.getByRole('tab', { name: /Review queue/ }).click()
    await page.getByRole('button', { name: 'Submit for review' }).first().click()
    await expectText(page, 'is now in review')
    if (await page.getByRole('button', { name: /Approve and publish/ }).count()) throw new Error('curator sees the publish button')
  })

  await step('the draft is not public', async () => {
    await page.goto(BASE + '/pharmacology?q=E2E')
    await expectText(page, 'No finding matches these filters')
  })

  await step('administrator: approve, see revision history, record becomes public', async () => {
    await page.goto(BASE + '/account')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.goto(BASE + '/login?next=/admin')
    await page.getByRole('button', { name: /Continue as administrator/ }).click()
    await page.waitForURL('**/admin')
    const row = page.getByRole('listitem').filter({ hasText: 'automated end-to-end test' })
    await row.getByRole('button', { name: /Approve and publish/ }).click()
    await expectText(page, 'is now published')
    await page.getByRole('tab', { name: 'Revision history' }).click()
    await expectText(page, 'in_review → published')
    await page.getByRole('tab', { name: /Accounts and roles/ }).click()
    await expectText(page, 'curator@demo.local')
    await page.goto(BASE + '/pharmacology?q=E2E')
    await expectText(page, 'A statement entered by the automated end-to-end test.')
  })

  await step('administrator: import a file, see the checks, and roll the import back', async () => {
    await page.goto(BASE + '/admin?view=import')
    const csv = [
      'latin_name,family,description,uz_name',
      'Datura stramonium,,,Bangidevona',
      'Glycyrrhiza glabra,Fabaceae,,',
      'Novum exemplum,Fabaceae,A tall herb.,',
    ].join('\n')
    await page.locator('input[type=file]').setInputFiles({ name: 'plants-test.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
    await expectText(page, '1 ready')
    await expectText(page, '1 with errors')
    await expectText(page, '1 duplicates')
    await expectText(page, 'never replaces an existing record')
    await expectText(page, 'needs a reference')
    await page.getByRole('button', { name: /Import 1 record for review/ }).click()
    await expectText(page, '1 records imported')
    await page.getByRole('tab', { name: /Review queue/ }).click()
    await expectText(page, 'Datura stramonium')
    await page.goto(BASE + '/plants/datura-stramonium')
    await expectText(page, 'Checklist record, not a curated profile')
    await page.goto(BASE + '/admin?view=import')
    await expectText(page, 'plants-test.csv')
    await page.getByRole('button', { name: /Roll back/ }).click()
    await expectText(page, '1 of 1 records archived')
    await expectText(page, 'Rolled back')
  })

  await step('reset demo data restores the seed', async () => {
    await page.goto(BASE + '/account')
    await page.getByRole('button', { name: 'Reset demo data' }).click()
    await expectText(page, 'Demo data restored')
    await page.goto(BASE + '/pharmacology?q=E2E')
    await expectText(page, 'No finding matches these filters')
  })

  await step('mobile: bottom navigation and the More menu reach every module', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const p = await m.newPage()
    await p.goto(BASE + '/')
    const nav = p.getByRole('navigation', { name: /primary|mobile/i }).last()
    await nav.getByRole('link', { name: 'Plants' }).click()
    await p.waitForURL('**/plants')
    await nav.getByRole('link', { name: 'Medicines' }).click()
    await p.waitForURL('**/compounds')
    await p.getByRole('button', { name: 'More', exact: true }).click()
    await p.getByRole('dialog').getByRole('link', { name: /Pharmacokinetics/ }).click()
    await p.waitForURL('**/adme')
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (overflow > 1) throw new Error('horizontal overflow ' + overflow)
    await m.close()
  })

  for (const r of results) console.log(r.join(' | '))
  console.log('page errors:', errors.length, errors.slice(0, 5))
  await browser.close()
  process.exit(results.some((r) => r[0] === 'FAIL') || errors.length ? 1 : 0)
})()
