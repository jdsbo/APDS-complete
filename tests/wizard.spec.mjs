import { test, expect } from '@playwright/test';

/*
 * Wizard E2E (WIZ-01..05) — Playwright spec for the 7-question Investment
 * Strategy Wizard introduced in Phase 8 plan 08-02.
 *
 * Test scope:
 *   - happy path archetype 3 (mid-career moderate)
 *   - WIZ-04 branching: age 18-29 inserts Q5.1, age 60+ clamps aggressive
 *   - WIZ-02 draft persistence: refresh shows Resume modal
 *   - WIZ-01 validation: Next disabled until age selected
 *   - P-WZ-3 XSS prevention: persona name script tag does not execute
 *   - WIZ-02/05 cleanup: localStorage draft cleared after successful commit
 *
 * Assumes: server running on baseURL (default http://localhost:5000) with
 * USE_LEGACY_SPA=false so the React bundle is served. Cleanup hook deletes
 * any cp_<uuid> personas this spec creates so /api/personas/list is not
 * polluted between runs.
 *
 * Note: RadioGroup uses native input + label visually-hidden pattern. The
 * label sits on top of the input, so getByLabel().click() trips the
 * "label intercepts pointer events" guard. We click the label directly via
 * its text — labels are clickable and forward focus/check to the input.
 */

const BASE = 'http://localhost:5000';

async function safeDelete(request, id) {
  if (!id) return;
  try {
    await request.delete(`${BASE}/api/personas/${id}`);
  } catch {
    // ignore — already deleted or server stopped
  }
}

// Helper: click an option label by its visible text. Uses .first() because
// some labels share substrings (e.g. "Some" appears in both Q4 hold copy
// and Q7 experience). Tests pass full unique labels to avoid ambiguity.
async function clickOption(page, labelText) {
  await page.locator('label', { hasText: labelText }).first().click();
}

test.describe('Wizard E2E (WIZ-01 to WIZ-05)', () => {
  // Track persona IDs created during this spec for cleanup.
  const createdIds = [];

  test.afterAll(async ({ request }) => {
    for (const id of createdIds) {
      await safeDelete(request, id);
    }
  });

  test.beforeEach(async ({ page }) => {
    // Clean localStorage before each test to avoid draft pollution.
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('happy path: mid-career moderate archetype creates persona and navigates to dashboard (WIZ-01, WIZ-03, WIZ-05)', async ({ page, request }) => {
    await page.goto('/wizard');

    // Q1 Age
    await expect(page.getByText('What is your age?')).toBeVisible();
    await clickOption(page, '30 to 44');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q2 Capital
    await expect(page.getByText('How much capital are you investing?')).toBeVisible();
    await clickOption(page, '$100,000');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q3 Horizon
    await expect(page.getByText('What is your investment horizon?')).toBeVisible();
    await clickOption(page, 'Medium — 5 to 15 years');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q4 Downturn
    await expect(page.getByText(/your portfolio dropped 30/)).toBeVisible();
    await clickOption(page, 'Hold and wait for recovery');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q5 Goal (native select)
    await expect(page.getByText('What is your primary goal?')).toBeVisible();
    await page.locator('#goal-select').selectOption('house');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q6 Investor Type — NO Q5.1 since age = 30-44
    await expect(page.getByText('Which best describes you?')).toBeVisible();
    await clickOption(page, 'Retail (individual investor)');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q7 Experience
    await expect(page.getByText('How much investment experience do you have?')).toBeVisible();
    await clickOption(page, 'Some — I have invested before');
    await page.getByRole('button', { name: 'Next' }).click();

    // Preview — derived persona shown
    await expect(page.getByRole('heading', { name: 'Review your persona' })).toBeVisible();
    await expect(page.getByText(/Risk tolerance:.*Moderate/)).toBeVisible();
    await expect(page.getByText(/Capital:.*\$100,000/)).toBeVisible();
    await expect(page.getByText(/Investor type:.*Retail/)).toBeVisible();

    // Need a unique name to avoid uniqueness collision across test runs / tests.
    const uniqueName = `E2E Wizard Happy ${Date.now()}`;
    await page.locator('#persona-name').fill(uniqueName);

    // Preview's primary button is now "Next" (plan 10-02 BLOCKER 2) — it
    // advances to the holdings step instead of committing.
    await page.getByRole('button', { name: 'Next' }).click();

    // Holdings step — Skip to commit without customizing allocations
    // (server uses the deployConfig fallback chain).
    await expect(
      page.getByRole('heading', { name: 'Customize your holdings' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();

    // Success screen appears
    await expect(page.getByRole('heading', { name: 'Persona created' })).toBeVisible({
      timeout: 10000,
    });

    // Verify backend has the new persona by name
    const personasRes = await request.get(`${BASE}/api/personas`);
    const personas = await personasRes.json();
    const created = personas.find((p) => p.name === uniqueName);
    expect(created).toBeTruthy();
    expect(created.capital).toBe(100000);
    expect(created.riskTolerance).toBe('moderate');
    expect(created.investorType).toBe('retail');
    if (created) createdIds.push(created.id);
  });

  test('branching: age 18-29 inserts retirement horizon question (WIZ-04)', async ({ page }) => {
    await page.goto('/wizard');
    await clickOption(page, '18 to 29');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q2 Capital
    await clickOption(page, '$10,000');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q3 Horizon
    await clickOption(page, 'Long — more than 15 years');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q4 Downturn
    await clickOption(page, 'Buy more at lower prices');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q5 Goal
    await page.locator('#goal-select').selectOption('wealth_building');
    await page.getByRole('button', { name: 'Next' }).click();

    // Q5.1 — INSERTED because age=18-29
    await expect(page.getByText('How many years until you plan to retire?')).toBeVisible();
    // Step counter reflects inserted retirementHorizon + appended holdings step:
    // 7 base questions + retirementHorizon + preview + holdings = 10 total (v2.1
    // plan 10-02 added holdings step). After Q1-Q5 we are on the 6th step of 10.
    await expect(page.getByText(/Step 6 of 10/)).toBeVisible();
  });

  test('branching: age 60+ caps aggressive risk in preview (WIZ-04)', async ({ page, request }) => {
    await page.goto('/wizard');
    await clickOption(page, '60 or older');
    await page.getByRole('button', { name: 'Next' }).click();

    await clickOption(page, '$1,000,000');
    await page.getByRole('button', { name: 'Next' }).click();

    await clickOption(page, 'Long — more than 15 years');
    await page.getByRole('button', { name: 'Next' }).click();

    await clickOption(page, 'Buy more at lower prices');
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('#goal-select').selectOption('wealth_building');
    await page.getByRole('button', { name: 'Next' }).click();

    await clickOption(page, 'Retail (individual investor)');
    await page.getByRole('button', { name: 'Next' }).click();

    await clickOption(page, 'None — this is new to me');
    await page.getByRole('button', { name: 'Next' }).click();

    // Preview shows clamped moderate + the (capped) annotation
    await expect(page.getByText(/Risk tolerance:.*Moderate/)).toBeVisible();
    await expect(page.getByText(/capped.*not available for age 60\+/)).toBeVisible();
  });

  test('draft persistence: refresh mid-wizard shows resume modal (WIZ-02)', async ({ page }) => {
    await page.goto('/wizard');

    await clickOption(page, '30 to 44');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, '$100,000');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Medium — 5 to 15 years');
    await page.getByRole('button', { name: 'Next' }).click();

    // Verify draft was persisted to localStorage
    const draftBefore = await page.evaluate(() => {
      const raw = localStorage.getItem('apds-app-v1');
      if (!raw) return null;
      return JSON.parse(raw)?.state?.wizard?.draft;
    });
    expect(draftBefore).toBeTruthy();
    expect(draftBefore.answers.age).toBe('30-44');

    // Reload — resume modal should appear
    await page.reload();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Discard wizard progress/)).toBeVisible();

    await page.getByRole('button', { name: 'Resume draft' }).click();

    // After resume, modal closes and answers remain in store.
    await expect(page.getByRole('dialog')).not.toBeVisible();
    const draftAfter = await page.evaluate(() => {
      const raw = localStorage.getItem('apds-app-v1');
      if (!raw) return null;
      return JSON.parse(raw)?.state?.wizard?.draft;
    });
    expect(draftAfter.answers.age).toBe('30-44');
    expect(draftAfter.answers.capital).toBe(100000);
  });

  test('validation: Next is disabled until age is selected (WIZ-01)', async ({ page }) => {
    await page.goto('/wizard');
    const nextButton = page.getByRole('button', { name: 'Next' });
    await expect(nextButton).toBeDisabled();
    await clickOption(page, '30 to 44');
    await expect(nextButton).toBeEnabled();
  });

  test('XSS prevention: persona name input sanitized via React JSX escaping (P-WZ-3)', async ({ page }) => {
    await page.goto('/wizard');

    // Walk the mid-career moderate archetype to reach the preview.
    await clickOption(page, '30 to 44');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, '$100,000');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Medium — 5 to 15 years');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Hold and wait for recovery');
    await page.getByRole('button', { name: 'Next' }).click();
    await page.locator('#goal-select').selectOption('house');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Retail (individual investor)');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Some — I have invested before');
    await page.getByRole('button', { name: 'Next' }).click();

    // Preview — try injecting script in persona name
    const xssPayload = '<script>window.__xss=true</script>';
    await page.locator('#persona-name').fill(xssPayload);

    // Wait briefly for any potential script execution
    await page.waitForTimeout(200);

    // Assertion: window.__xss must remain undefined (script never executed)
    const xssExecuted = await page.evaluate(() => typeof window.__xss !== 'undefined');
    expect(xssExecuted).toBe(false);

    // The input value should contain the literal payload (controlled input)
    const inputValue = await page.locator('#persona-name').inputValue();
    expect(inputValue).toBe(xssPayload);
  });

  test('cleanup: localStorage draft cleared after successful commit (WIZ-02 + WIZ-05)', async ({ page, request }) => {
    await page.goto('/wizard');

    // Speed-run mid-career moderate archetype.
    await clickOption(page, '30 to 44');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, '$100,000');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Medium — 5 to 15 years');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Hold and wait for recovery');
    await page.getByRole('button', { name: 'Next' }).click();
    await page.locator('#goal-select').selectOption('house');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Retail (individual investor)');
    await page.getByRole('button', { name: 'Next' }).click();
    await clickOption(page, 'Some — I have invested before');
    await page.getByRole('button', { name: 'Next' }).click();

    // Need a unique name so this doesn't collide with the happy-path test.
    const uniqueName = `E2E Wizard Cleanup ${Date.now()}`;
    await page.locator('#persona-name').fill(uniqueName);

    // Preview → Next, then holdings step → Skip (plan 10-02 flow change).
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Skip' }).click();

    await expect(page.getByRole('heading', { name: 'Persona created' })).toBeVisible({
      timeout: 10000,
    });

    // localStorage draft should be cleared
    const draft = await page.evaluate(() => {
      const raw = localStorage.getItem('apds-app-v1');
      if (!raw) return undefined;
      return JSON.parse(raw)?.state?.wizard?.draft;
    });
    expect(draft).toBeNull();

    // Track for cleanup
    const personasRes = await request.get(`${BASE}/api/personas`);
    const personas = await personasRes.json();
    const created = personas.find((p) => p.name === uniqueName);
    if (created) createdIds.push(created.id);
  });
});
