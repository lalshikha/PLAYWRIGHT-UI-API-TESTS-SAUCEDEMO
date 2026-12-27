# BDD-to-Playwright End-to-End Conversion Playbook

This guide defines the exact, repeatable workflow for converting any BDD test case (Gherkin scenario or manual BDD specification) into an executable Playwright-BDD test in the `swaglabs-uiapi-bdd-pw-ts` framework (`PLAYWRIGHT-UI-API-TESTS-SAUCEDEMO`). It is written for both QA engineers and AI coding agents operating on the repository.

---

## 1. Non-Negotiable Ground Rules

1. **Zero Hallucination:** Never guess `data-test` attributes, CSS selectors, ARIA roles, API endpoints, JSON keys, or step signatures. Every reused step or locator must exist in the repository; every new locator must be verified against the live running application.
2. **Reuse-First Mandate:** Always map each BDD step to existing step definitions, existing locator keys, existing Page Object methods, and existing `testData` / `env` keys first. Create a new step, locator, or Page Object method **only** after confirming no existing equivalent or near-duplicate exists.
3. **No Duplicate or Near-Duplicate Steps:** `playwright-bdd` (`8.4.2`) fails or throws ambiguous-step errors when two Cucumber expressions match the same Gherkin line. Before writing a new step, grep `src/step-definitions/` for similar phrasing.
4. **Live App Verification for New Locators:** Whenever a required element is not already in `src/config/config_locators.ts`, launch and inspect the live application to capture a verified primary locator **and** at least one resilient fallback locator.
5. **Executable & Passing by Default:** Run `bddgen` and execute the test before finishing. The test must pass cleanly unless a genuine application defect is confirmed. Never weaken assertions, add blind sleeps, or mock away a real defect just to force a green run.
6. **Do Not Commit Anything:** Never run `git add`, `git commit`, or `git push`. Leave all changes as unstaged local edits for human review, and verify with `git status` at the end.

---

## 2. Framework Architecture Quick Reference

Every file you touch must follow the exact directory structure and wiring configured in `playwright.config.ts` and `package.json`:

| Layer | Repository Path | Role & Key Rule |
| :--- | :--- | :--- |
| Feature files | `src/features/ui/*.feature` and `src/features/functional/*.feature` | Gherkin scenarios compiled by `bddgen` into `.features-gen/` |
| Shared UI steps | `src/step-definitions/shared/commonSteps.ts` | Generic reusable UI steps (`open`, `enter`, `click`, `visible`, `text`, `clickable`) |
| Feature UI steps | `src/step-definitions/ui/*Steps.ts` | Domain-specific UI steps (`loginSteps.ts`, `inventorySteps.ts`, `uiSteps.ts`, `dataUtilSteps.ts`) |
| API steps | `src/step-definitions/functional/apiCommonSteps.ts`, `apiSteps.ts` | Karate-style HTTP request/response steps and API service steps |
| Fixtures & BDD binding | `src/fixtures/Fixtures.ts` | Exports `test`, `Given`, `When`, `Then`, Page Object fixtures (`loginPage`, `inventoryPage`, `commonPage`), `apiService`, and `td` |
| Hooks | `src/hooks/hooks.ts` | `BeforeAll`, `AfterAll`, `Before`, `After`, `BeforeStep`, `AfterStep` (captures console/page errors and failure screenshots into `test-results/hooks/`) |
| Locators | `src/config/config_locators.ts` | Central `L` map of `LocatorDef` (`string` or `{ primary, fallbacks }`) and `LocatorKey` union type |
| Locator validator | `src/utils/asLocatorKey.ts` | Validates step string keys against `L` at runtime |
| Page Objects | `src/pages/BasePage.ts`, `LoginPage.ts`, `InventoryPage.ts`, `CommonPage.ts` | All pages extend `BasePage`; `BasePage` provides fallback resolution via `getWorkingLocatorByKey()` |
| API Service | `src/services/ApiService.ts` | Wraps Playwright `APIRequestContext` (`setUrl`, `setPath`, `setHeader`, `setQueryParam`, `setBody`, `send*Request`) |
| Test Data & URLs | `src/test-data/<ENV>/<feature>.json`, `src/utils/testData.ts`, `src/utils/dataUtils.ts` | JSON data resolved via `testdata.<key>` + `@TCId-xxx`; URL keys in `testData.ts`; Faker/date/Excel helpers in `DataUtils` |
| Environment Config | `env/<ENV>.env` (default `ENV=dev`) | Loaded by `playwright.config.ts` via `dotenv.config` |

> **Important `playwright.config.ts` behavior:** `defineBddConfig` sets `missingSteps: 'fail-on-gen'`. Running `npm run bddgen` immediately fails if any Gherkin step lacks a matching step definition. Also, the `chromium` project loads `storageState` (`./src/test-data/storageState.json` via `storage-state-setup`), meaning scenarios opening `saucedemoInventoryUrl` start pre-authenticated, whereas login scenarios open `saucedemoUrl` directly.

---

## 3. Step-by-Step Conversion Workflow

### Phase 1: Classify the Incoming BDD Test Case

Before writing any code, break down the BDD test case into these attributes:

1. **Test Type & Target Folder:**
   * Browser UI flow -> `src/features/ui/<feature>.feature` (must include `@ui`)
   * API / HTTP contract flow -> `src/features/functional/<feature>.feature` (must include `@api` and `@functional`)
2. **Required Tags:**
   * Suite tags used in `package.json`: `@smoke`, `@regression`, `@ui`, `@api`, `@login`, `@inventory`, `@petstore`
   * Scenario ID tag (mandatory if using `testdata.*`): `@TCId-<Prefix><Number>` (for example, `@TCId-Login003`, `@TCId-Inv005`, `@TCId-1004`). `Fixtures.ts` throws an error if `testdata.*` is used without a `@TCId-` tag.
3. **Authentication State:**
   * If the test verifies login or unauthenticated behavior, start from `Given user opens "saucedemoUrl"`.
   * If the test starts on an authenticated page (such as Inventory), start from `Given user opens "saucedemoInventoryUrl"` (reuses `storageState` from `storage-state-setup`).
4. **Data Strategy:**
   * Static per-scenario values -> `src/test-data/dev/<feature>.json` under `"TCId-..."` and referenced as `testdata.<key>`.
   * Parameterized multi-row cases -> Gherkin `Scenario Outline` with `Examples:`.
   * Dynamic unique values -> `DataUtils` (`src/utils/dataUtils.ts`: `email()`, `personName()`, `randomAlphaNum()`, `uuid()`, date helpers).

---

### Phase 2: Reuse-First Inventory Audit (Mandatory Before Creating Anything)

Map every single line of your BDD test case against the existing framework catalogs below. Do **not** invent a new step or locator if an existing one already satisfies the intent.

#### 2.1 Existing Reusable UI Steps (`src/step-definitions/shared/commonSteps.ts`)

| Gherkin Step Pattern | Underlying Action / Assertion | Supports Fallback Locators? | Supports `testdata.*`? |
| :--- | :--- | :--- | :--- |
| `Given user opens "{urlKey}"` | `page.goto(testData[urlKey])` + `waitForLoadState('networkidle')` | N/A | No (uses `testData.ts` keys) |
| `When user enters "{value}" in "{key}"` | `commonPage.inputInElementByKey(asLocatorKey(key), td(value))` | Yes | Yes (`td(value)`) |
| `When user clicks "{key}"` | `commonPage.clickByKey(asLocatorKey(key))` | Yes | N/A |
| `Then "{key}" should be visible` | `commonPage.assertVisibleByKey(asLocatorKey(key))` | Yes | N/A |
| `Then "{key}" text should be "{expectedText}"` | `commonPage.assertContainsTextByKey(asLocatorKey(key), expectedText)` | Yes | No (literal string) |
| `Then "{key}" text should not be "{unexpectedText}"` | `commonPage.assertNotContainsTextByKey(asLocatorKey(key), unexpectedText)` | Yes | No (literal string) |
| `Then page title should be "{expectedText}"` | `commonPage.assertElementByTextIsVisible(expectedText, true)` | N/A | No |
| `Then page title should not be "{expectedText}"` | `commonPage.assertElementByTextIsNotVisible(expectedText, true)` | N/A | No |
| `Then "{key}" should be clickable` | `commonPage.assertClickableByKey(asLocatorKey(key))` (`toBeEnabled()`) | Yes | N/A |
| `Then "{key}" should not be clickable` | `commonPage.assertNotClickableByKey(asLocatorKey(key))` (checks tag is not `BUTTON`/`A`/`INPUT`) | Yes | N/A |
| `Then "{key}" should be a clickable link` | `commonPage.assertClickableLinkByKey(asLocatorKey(key))` (visible, enabled, `<a>`, non-empty `href`) | Yes | N/A |

#### 2.2 Existing Domain & Visual UI Steps

| File | Gherkin Step Pattern | Underlying Action |
| :--- | :--- | :--- |
| `src/step-definitions/ui/loginSteps.ts` | `When user performs UI login with "{username}" and "{password}"` | `loginPage.attemptLogin(td(username), td(password))` |
| `src/step-definitions/ui/uiSteps.ts` | `Then visual validation passes for "{locatorKey}" element` | `commonPage.assertVisualElement(locatorKey)` |
| `src/step-definitions/ui/uiSteps.ts` | `Then visual validation passes for "{pageName}" page` | `commonPage.assertVisualPage(pageName)` |
| `src/step-definitions/ui/dataUtilSteps.ts` | `When user enters random registration data` | Fills `Email` and `Password` labels via `DataUtils` |

#### 2.3 Existing Reusable API Steps (`src/step-definitions/functional/apiCommonSteps.ts`)

| Category | Existing Gherkin Steps |
| :--- | :--- |
| Request setup | `Given url <ENV_VAR>`, `Given path <ENV_VAR>`, `Given header <key> = "<val>"`, `Given param <key> = "<val>"`, `Given body is '<json>'`, `Given request body is cleared`, `Given all request context is cleared` |
| HTTP methods | `When method get`, `When method post`, `When method put`, `When method patch`, `When method delete`, `When method options`, `When method head` |
| Status & headers | `Then status <int>`, `Then match response.headers['content-type'] contains "<val>"`, `Then match response has header "<name>"`, `Then match response header <name> == "<val>"`, `Then match response header <name> contains "<val>"` |
| Type & emptiness | `Then match response is not empty`, `Then match response is empty`, `Then match response is an object`, `Then match response is an array of objects`, `Then match response is null`, `Then match response is a number`, `Then match response is a string`, `Then match response is a boolean` |
| Field checks | `Then match response has field "<path>"`, `Then match response.<path> == <val>`, `!= <val>`, `contains "<val>"`, `does not contain "<val>"`, `> <num>`, `< <num>`, `>= <num>`, `<= <num>` |
| Array checks | `Then match response array length is [greater than\|less than\|at least\|at most] <int>`, `Then match each response[*].<path> == <val>`, `!= <val>`, `contains "<val>"` |
| Performance & store | `Then match response time should be (less than\|greater than) <int> ms`, `When I store response.<path> as "<var>"`, `When I store the response as "<var>"` |

#### 2.4 Existing URL Keys (`src/utils/testData.ts`)

* `saucedemoUrl` (`process.env.APP_URL ?? process.env.BASE_URL ?? 'https://www.saucedemo.com/'`)
* `saucedemoInventoryUrl` (`${saucedemoUrl}/inventory.html`)
* `googleUrl` (`process.env.GOOGLE_URL ?? 'https://www.google.com/'`)

#### 2.5 Existing Locator Keys (`src/config/config_locators.ts`)

Always search `src/config/config_locators.ts` before adding a key. Existing groups:

* **Login (`login_*`):** `login_username`, `login_password`, `login_loginButton` (with fallback `login-button`), `login_error`
* **Inventory Header/Nav (`inventory_*`):** `inventory_headerContainer`, `inventory_primaryHeader`, `inventory_secondaryHeader`, `inventory_openMenu`, `inventory_closeMenu`, `inventory_hamburgerMenu`, `inventory_allItemsLink`, `inventory_aboutLink`, `inventory_logoutLink`, `inventory_resetAppStateLink`, `inventory_shoppingCartLink`
* **Inventory Title/Sort:** `inventory_pageTitle`, `inventory_title`, `inventory_productSortContainer`, `inventory_activeOption`
* **Inventory Containers:** `inventory_page`, `inventory_container`, `inventory_list`, `inventory_item`
* **Inventory Products:** Backpack (`inventory_backpackImgLink`, `inventory_backpackImg`, `inventory_backpackTitleLink`, `inventory_backpackPrice`, `inventory_addToCartButton`), Bike Light (`inventory_bikeLight*`), Bolt T-Shirt (`inventory_boltTShirt*`), Fleece Jacket (`inventory_fleecJacket*` — note existing spelling), Onesie (`inventory_onesie*`), Red T-Shirt (`inventory_redTShirt*`)
* **Inventory Footer:** `inventory_footer`, `inventory_socialTwitter`, `inventory_socialFacebook`, `inventory_socialLinkedin`, `inventory_footerCopy`

#### 2.6 Audit Decision Matrix

For each step in your BDD test case, classify it into one of three buckets:

1. **Full Reuse:** Both the step definition and locator key exist -> write the Gherkin line directly using the existing phrasing and key.
2. **Locator-Only Addition:** The step definition exists (e.g., `When user clicks "{key}"` or `Then "{key}" should be visible`), but the target element is not in `config_locators.ts` -> go to **Phase 3** to inspect the live app and add only the locator key.
3. **New Step + Page Method (+ Locator if needed):** The user action or assertion is genuinely new (e.g., selecting a dropdown option, asserting element count, asserting URL, checking cart badge count, completing checkout) -> go to **Phase 3** and **Phase 4**.

---

### Phase 3: Live Application Discovery (Only When New Locators/Behaviors Are Needed)

Never guess selectors from memory. Inspect the real running application before writing a single new locator.

#### 3.1 Launch & Inspect the Live Application

Use either of these verified methods:

* **Method A — Playwright Codegen / Inspector (local CLI):**

  ```bash
  npx playwright codegen https://www.saucedemo.com/
  ```

  Or, to open directly with saved authentication state:

  ```bash
  npx playwright codegen --load-storage=src/test-data/storageState.json https://www.saucedemo.com/inventory.html
  ```

  Walk through the exact scenario steps, inspect each target element in DevTools or the Playwright Pick Locator tool, and record its attributes (`data-test`, `id`, ARIA `role` + accessible `name`, visible text).
* **Method B — Playwright MCP (when using an AI coding agent with Playwright MCP):** Navigate to the app URL (`APP_URL` from `env/dev.env`), perform the prerequisite UI actions, capture the accessibility snapshot, and inspect the live DOM attributes of each target element before editing any file.

#### 3.2 Locator Prefix Syntax Supported by `BasePage.resolveRawLocator()`

`src/pages/BasePage.ts` resolves raw locator strings using these exact rules:

| Prefix | Example Value | Playwright Resolution in `BasePage.ts` |
| :--- | :--- | :--- |
| *(none — default)* | `'shopping-cart-badge'` | `page.locator('[data-test="shopping-cart-badge"]')` |
| `role:` | `'role:button\|Checkout'` | `page.getByRole('button', { name: 'Checkout' })` |
| `text:` | `'text:Your Cart'` | `page.getByText('Your Cart', { exact: true })` |
| `id:` | `'id:checkout'` | `page.locator('#checkout')` |
| `title:` | `'title:Open Menu'` | `page.getByTitle('Open Menu')` |
| `css:` | `'css:.cart_item'` | `page.locator('.cart_item')` |

#### 3.3 Primary + Fallback Locator Selection Rules

For every new locator you add, define both a `primary` and at least one `fallbacks` entry using the `LocatorDef` object format:

1. **Primary locator priority:** `data-test` (no prefix) -> `role:<role>|<accessible name>` -> `id:<id>`.
2. **Fallback locator priority:** Pick a *different* resilient strategy from the primary so a single attribute rename does not break both. For example:
   * If `primary` is a `data-test` value, make `fallbacks` use `id:` or `role:`.
   * If `primary` is `role:`, make `fallbacks` use `data-test` or `css:`.
3. **What to avoid:**
   * Avoid positional selectors like `:nth-child(...)` (fragile when sort order changes).
   * Avoid chaining long DOM paths (`div > div > span`).
   * Verify that both `primary` and every fallback resolve to **exactly 1** element on the live page (strict-mode safe).

Example format in `src/config/config_locators.ts`:

```ts
checkout_continueButton: {
  primary: '<verified-data-test-from-live-app>',
  fallbacks: ['id:<verified-id>', 'role:button|<verified-name>'],
},
```

---

### Phase 4: Implement Only What Is Missing

Follow the exact layering rules of this framework: **Feature -> Step Definition -> Page Object -> BasePage -> Locators**. Never put raw CSS/XPath selectors inside `.feature` files or step definitions.

#### 4.1 Add New Locators (`src/config/config_locators.ts`)

1. Follow the naming convention `<page>_<camelCaseElement>` (e.g., `cart_checkoutButton`, `checkout_firstName`).
2. Group entries under a clear page comment (`// Cart page`, `// Checkout page`).
3. Keep `as const satisfies Record<string, LocatorDef>` intact so `LocatorKey` and `asLocatorKey()` automatically validate the new keys at compile time and runtime.
4. *(Note: If you have already applied the per-page POM locator refactor where each page holds `static readonly locators` and `config_locators.ts` spreads them into `L`, add the new locators to that page class's `static readonly locators` instead and re-export them in `config_locators.ts`.)*

#### 4.2 Add Page Object Methods (Only for Multi-Step Flows or New Interactions)

* Do **not** add a Page Object method if `CommonPage` / `BasePage` already handles it (`clickByKey`, `inputInElementByKey`, `assertVisibleByKey`, `assertContainsTextByKey`, `assertClickableByKey`, `assertClickableLinkByKey`).
* Add a domain method to an existing Page Object (`src/pages/LoginPage.ts`, `src/pages/InventoryPage.ts`) or create a new Page Object (e.g., `src/pages/CartPage.ts`) extending `BasePage` when:
  * You need a reusable Playwright interaction not yet in `BasePage` (such as `selectOption`, `toHaveCount`, `toHaveURL`, or `not.toBeVisible` by key), **or**
  * You are encapsulating a cohesive multi-step business workflow (like `LoginPage.attemptLogin`).
* Always use `this.getWorkingLocatorByKey(key)` (or `this.clickByKey` / `this.inputInElementByKey`) inside Page Object methods so fallback locators are honored. Note that `this.$(key)` in the original `BasePage.ts` returns only the primary locator unless updated to `locator.or()`.
* If you create a **new** Page Object class (e.g., `CartPage.ts`), register it in `src/fixtures/Fixtures.ts`:
  1. Add `cartPage: CartPage;` to `export type AppFixtures`.
  2. Add the fixture definition inside `base.extend<AppFixtures>({ ... })`:

     ```ts
     cartPage: async ({ page }, use) => {
       await use(new CartPage(page));
     },
     ```

#### 4.3 Add New Step Definitions (Only After Passing Phase 2 Audit)

1. **Choose the right file:**
   * Generic UI action/assertion usable across all pages -> `src/step-definitions/shared/commonSteps.ts`
   * Page/feature-specific UI flow -> `src/step-definitions/ui/<feature>Steps.ts`
   * API-specific flow -> `src/step-definitions/functional/<feature>Steps.ts`
2. **Import BDD keywords strictly from `Fixtures.ts`:**

   ```ts
   import { Given, When, Then } from '../../fixtures/Fixtures';
   import { asLocatorKey } from '../../utils/asLocatorKey';
   ```

   Never import `Given`/`When`/`Then` directly from `@cucumber/cucumber` or `playwright-bdd` without binding to the custom `test` fixture.
3. **Resolve test data and locator keys consistently:**
   * Pass locator key strings through `asLocatorKey(key)`.
   * Pass user input values through `td(value)` so the step supports both literal strings and `testdata.<key>` seamlessly.
4. **Check for duplicates before saving:**

   ```bash
   grep -rn "Given(\|When(\|Then(" src/step-definitions/
   ```

   Verify no existing regex or Cucumber expression overlaps with your new step.

#### 4.4 Add Test Data & URLs (If Needed)

* **Feature JSON (`src/test-data/dev/<feature>.json`):**
  * The JSON filename **must match** the `.feature` filename (e.g., `src/features/ui/cart.feature` -> `src/test-data/dev/cart.json`).
  * Top-level keys **must match** the scenario's `@TCId-...` tag without `@` (e.g., `@TCId-Cart001` -> `"TCId-Cart001": { ... }`).
  * Inside the `.feature` file, reference values as `"testdata.<field>"`.
* **URL Keys (`src/utils/testData.ts`):**
  * If the test navigates to a new URL, add it to the `TestData` type and `testData` object in `src/utils/testData.ts` so `Given user opens "<urlKey>"` works without a new navigation step.
* **API Endpoints (`env/dev.env`):**
  * Add new API base URLs or endpoint paths to `env/dev.env` so `Given url <VAR>` and `Given path <VAR>` work out of the box.

#### 4.5 Write the Feature File (`src/features/ui/<feature>.feature` or `src/features/functional/<feature>.feature`)

* Append the new scenario to the matching existing `.feature` file when it belongs to the same domain (`login.feature`, `inventory.feature`, `petstore.feature`), or create a new `.feature` file for a new domain.
* Include feature-level tags (`@ui`, `@regression`, `@<domain>`) and a unique scenario-level `@TCId-...` tag.
* Use `Background:` only for preconditions shared by **every** scenario in that feature file.
* Keep steps declarative, readable, and aligned with existing phrasing in `commonSteps.ts` / `apiCommonSteps.ts`.

---

### Phase 5: Generate, Dry-Run, Execute & Verify

Run these commands in sequence from the repository root. Every step must succeed.

1. **Generate Playwright specs from Gherkin (validates zero missing or ambiguous steps):**

   ```bash
   npm run bddgen
   ```

   * Because `playwright.config.ts` sets `missingSteps: 'fail-on-gen'`, any unmatched step fails immediately here.
   * If you renamed or deleted a `.feature` file, run `npm run clean:bdd` (or delete `.features-gen`) before `npm run bddgen` so stale generated specs do not linger.

2. **Verify test discovery without launching browsers:**

   ```bash
   npm run pw:list
   ```

   Confirm your new scenario appears under the expected project (`chromium`).

3. **Run the newly added scenario in isolation first:**

   ```bash
   npx playwright test --grep "@TCId-<YourId>"
   ```

   For visual debugging if needed:

   ```bash
   npx playwright test --grep "@TCId-<YourId>" --headed
   ```

4. **Run the related feature tag suite to ensure zero regressions or step collisions:**

   * Login: `npm run pw:login`
   * Inventory: `npm run pw:inventory`
   * All UI: `npm run pw:ui`
   * All API: `npm run pw:api`

5. **Inspect reporter output:**

   * Check terminal output from `src/reporters/flaky-reporter.ts` (`Retried tests`, `Flaky tests`, `Failed after retries`, plus `Total`/`Passed`/`Failed` if updated).
   * Check `playwright-report/` (`npx playwright show-report`) if any retry or warning occurred.
   * Check logs for `[warn] Fallback locator used for key "..."` — if a fallback triggered on a brand-new test, your primary locator is wrong and must be corrected immediately.

---

### Phase 6: Failure Triage — Test Bug vs. Application Defect

If the new test fails on execution, diagnose systematically before editing anything:

| Symptom | Likely Cause | Action |
| :--- | :--- | :--- |
| `bddgen` fails with `Missing step definition` | Typo in Gherkin wording or parameter type (`{string}` vs `{word}` vs `{int}`) | Match the exact Cucumber expression in `src/step-definitions/` |
| `bddgen` fails with `Multiple step definitions matched` | Duplicate or overlapping step pattern | Remove the duplicate step and reuse the existing one |
| `Unknown locator key "..."` | Key missing from `src/config/config_locators.ts` or typo in `.feature` | Fix key name or add verified key to `config_locators.ts` |
| `Missing @TCId-xxx tag` or `No data for TCId-...` | Missing `@TCId-` tag or mismatch between `.feature` name and `src/test-data/dev/<feature>.json` | Align tag, filename, and JSON key |
| `No locator matched for key "..."` | Selector wrong, element not yet rendered (800ms per-locator timeout in `getWorkingLocatorByKey`), or wrong page state | Inspect screenshot in `test-results/hooks/` and trace (`npx playwright show-trace <trace.zip>`), re-verify in live app |
| Assertion fails on real app behavior (e.g., wrong price, wrong error message, broken button, wrong HTTP status) | **Potential Application Defect** | Reproduce manually in the live browser/API. If confirmed as an app bug, **do not alter the expected result to make it pass**. Report the exact failing step, expected vs. actual behavior, screenshot/trace path, and leave the test accurately asserting the expected requirement. |

---

### Phase 7: Worked End-to-End Example (Reuse-First Walkthrough)

**Incoming BDD Test Case:**

> *Verify that a logged-in user on the Inventory page can see the Sauce Labs Onesie product link as clickable and click its Add to Cart button, and confirm the shopping cart link remains visible.*

1. **Phase 1 (Classify):** UI test (`@ui`, `@regression`, `@inventory`), belongs in `src/features/ui/inventory.feature`, starts pre-authenticated via existing `Background: Given user opens "saucedemoInventoryUrl"`, assign next ID `@TCId-Inv005`.
2. **Phase 2 (Reuse-First Audit):**
   * `Given user opens "saucedemoInventoryUrl"` -> **Exists** in `commonSteps.ts` and `inventory.feature` Background.
   * `Then "inventory_onesieTitleLink" should be a clickable link` -> **Step exists** in `commonSteps.ts`; **locator exists** in `config_locators.ts` (`inventory_onesieTitleLink: 'item-2-img-link'` / `'item-2-title-link'`).
   * `When user clicks "inventory_onesieAddToCart"` -> **Step exists** in `commonSteps.ts`; **locator exists** in `config_locators.ts` (`inventory_onesieAddToCart: 'add-to-cart-sauce-labs-onesie'`).
   * `Then "inventory_shoppingCartLink" should be visible` -> **Step exists** in `commonSteps.ts`; **locator exists** in `config_locators.ts` (`inventory_shoppingCartLink: 'shopping-cart-link'`).
   * **Result:** Zero new step definitions, zero new locators, zero new Page Object methods needed.
3. **Phase 3 (Live Discovery):** Skipped because all locators already exist in `config_locators.ts`. *(If the scenario also checked a new element not in `config_locators.ts`—such as the remove button or cart badge—you would run `npx playwright codegen --load-storage=src/test-data/storageState.json https://www.saucedemo.com/inventory.html`, inspect the live element, and add `{ primary: '<verified>', fallbacks: ['<verified-fallback>'] }` to `config_locators.ts`.)*
4. **Phase 4 (Feature Update):** Append to `src/features/ui/inventory.feature`:

   ```gherkin
   @TCId-Inv005
   Scenario: Verify user can add Sauce Labs Onesie to cart from inventory page
     Then "inventory_onesieTitleLink" should be a clickable link
     When user clicks "inventory_onesieAddToCart"
     Then "inventory_shoppingCartLink" should be visible
   ```
5. **Phase 5 (Execute & Verify):**

   ```bash
   npm run bddgen
   npx playwright test --grep "@TCId-Inv005"
   ```

   Confirm `1 passed`, `0 flaky`, `0 failed`.

---

### Phase 8: Final Pre-Handoff Checklist

Before concluding any BDD-to-Playwright conversion, verify every item:

* \[ \] **No duplicate steps:** Checked `src/step-definitions/` and reused existing steps wherever possible.
* \[ \] **No duplicate locators:** Checked `src/config/config_locators.ts` and reused existing keys wherever possible.
* \[ \] **Live-verified new locators with fallbacks:** Every newly added locator was verified on the running app and includes both `primary` and `fallbacks`.
* \[ \] **Framework layering respected:** No raw selectors in `.feature` or step files; `Given`/`When`/`Then` imported from `src/fixtures/Fixtures.ts`; `asLocatorKey()` and `td()` used where applicable.
* \[ \] **Data wiring verified:** `@TCId-xxx` tag matches `src/test-data/dev/<feature>.json` if `testdata.*` is used.
* \[ \] **End-to-end execution verified:** `npm run bddgen` succeeded with zero missing/ambiguous steps, and `npx playwright test --grep "@TCId-..."` ran and passed (or a confirmed application defect was documented without faking a pass).
* \[ \] **No Git commit performed:** Confirmed with `git status` that nothing was staged or committed.