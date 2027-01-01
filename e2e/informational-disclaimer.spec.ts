import { expect, test } from '@playwright/test'

test('NP-TRUST-004 keeps the bilingual disclaimer next to actual results', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('./')

  const salary = page.locator('.salary-inputs')
  const comparison = page.locator('.offer-comparison')
  const name = 'About these estimates'
  const germanName = 'Hinweis zu diesen Schätzwerten'
  const salaryNotice = salary.getByRole('complementary', { name })
  const comparisonNotice = comparison.getByRole('complementary', { name })
  await expect(salaryNotice).toHaveCount(0)
  await expect(comparisonNotice).toBeVisible()

  // Use only the fictional supported payroll smoke fixture.
  await page.locator('#np-gross').fill('5000')
  await page.getByLabel('Tax class', { exact: true }).selectOption('4')
  await page
    .getByLabel('Federal state', { exact: true })
    .selectOption('DE-BW')
  await page.getByLabel('Church-tax liability').selectOption('not_liable')
  await page.getByLabel('Date of birth', { exact: true }).fill('1990-01-01')
  await page.getByLabel('Number of children').fill('0')
  await page.locator('#np-insurance').selectOption('statutory')
  await page.locator('#np-standard-employment').check()
  await page.getByRole('button', { name: 'Check inputs' }).click()
  const salaryResult = salary.getByRole('region', { name: 'Salary summary' })
  await expect(salaryResult).toBeVisible()
  await expect(salaryNotice).toBeVisible()
  await expect(salaryNotice).toHaveText(/not an official payslip/)
  expect(
    await salaryNotice.evaluate(
      (element) =>
        element.previousElementSibling?.classList.contains('salary-summary'),
    ),
  ).toBe(true)

  for (const side of ['A', 'B']) {
    await page
      .getByLabel(`Offer ${side} gross salary (EUR)`, { exact: true })
      .fill('48000')
  }
  await page
    .getByLabel('Comparison tax class', { exact: true })
    .selectOption('1')
  await page
    .getByLabel('Comparison federal state', { exact: true })
    .selectOption('DE-BW')
  await page
    .getByLabel('Comparison date of birth', { exact: true })
    .fill('1990-01-01')
  await page.getByLabel(/Confirm shared standard payroll assumptions/).check()
  await page.getByRole('button', { name: 'Calculate net compensation' }).click()
  const comparisonResult = comparison.getByRole('region', {
    name: 'Offer net compensation results',
  })
  await expect(comparisonResult).toBeVisible()
  await expect(comparisonNotice).toBeVisible()
  await expect(comparisonNotice).toContainText('not an official payslip')
  expect(
    await comparisonNotice.evaluate((element) => {
      const results = document.querySelector(
        '[aria-label="Offer net compensation results"]',
      )
      if (!results) return false
      return Boolean(
        results.compareDocumentPosition(element) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      )
    }),
  ).toBe(true)

  await page.getByLabel('Language', { exact: true }).selectOption('de')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(salaryNotice).toHaveCount(0)
  await expect(comparisonNotice).toHaveCount(0)
  const germanSalary = salary.getByRole('complementary', { name: germanName })
  const germanComparison = comparison.getByRole('complementary', {
    name: germanName,
  })
  for (const notice of [germanSalary, germanComparison]) {
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('keine offizielle Gehaltsabrechnung')
    await expect(notice).toHaveCount(1)
    const link = notice.getByRole('link', {
      name: 'Berechnungsmethode und Einschränkungen lesen',
    })
    await expect(link).toHaveAttribute('href', '#methodology')
    const bounds = await notice.boundingBox()
    if (bounds === null) throw new Error('Expected visible notice bounds')
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(375.5)
    await link.focus()
    await link.press('Enter')
    await expect(page).toHaveURL(/#methodology$/)
    await expect(page.locator('#methodology')).toBeVisible()
  }

  // Print-mode visibility only: offer details are intentionally excluded
  // from salary printouts; the salary notice must not disappear as well.
  await page.emulateMedia({ media: 'print' })
  await expect(germanSalary).toBeVisible()
  await expect(germanComparison).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByLabel('Sprache', { exact: true }).selectOption('en')
  await expect(salaryNotice).toBeVisible()
  await expect(comparisonNotice).toBeVisible()
  await expect(page.locator('#np-gross')).toHaveValue('5000')
  await expect(page).not.toHaveURL(/48000|5000|1990/)
})
