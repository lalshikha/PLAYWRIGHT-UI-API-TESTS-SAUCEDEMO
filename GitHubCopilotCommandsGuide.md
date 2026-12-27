# GitHub Copilot Commands for This Playwright-BDD Framework

This guide collects useful Copilot Chat prompts, VS Code slash commands, and terminal commands for working in this repository. It explains what each one does, when to use it, and gives examples.

## 1. Copilot Chat prompts

These are natural-language prompts, not fixed built-in commands. Enter them in Copilot Chat. Use `@workspace` when you want Copilot to search and use repository context; availability and syntax can vary by VS Code and Copilot version.

| Prompt | Action | When to use it |
| --- | --- | --- |
| `@workspace convert this BDD scenario into the existing inventory feature following BDDToPWConversionGuide.md` | Asks Copilot to map a scenario to the framework and add it to the existing inventory feature. | Converting an inventory scenario. |
| `@workspace find existing step definitions and locator keys for this scenario` | Searches the framework for reusable step definitions and locator keys before proposing additions. | Before implementation or when unsure what already exists. |
| `@workspace add this scenario to inventory.feature using reuse-first and no hallucination` | Requests an inventory feature change that reuses existing framework elements and avoids guessed selectors. | Adding a scenario after providing its Gherkin text. |
| `@workspace run the smallest validation for @TCId-Inv004` | Requests a focused validation for the named scenario. | After editing a scenario; check the terminal command before approving or running it. |
| `@workspace explain where storage state is configured and applied` | Requests an explanation of where Playwright storage state is generated and loaded. | Investigating authentication setup. |
| `@workspace diagnose the failing Playwright test for @TCId-Inv004` | Asks Copilot to inspect the named test's failure output and relevant framework code. | When a focused run fails; include the error or trace details if available. |
| `@workspace inspect the diff and check it against BDDToPWConversionGuide.md` | Requests a review of current changes against the repository's conversion rules. | Before handing off local changes. |
| `@workspace suggest only the missing locator and verify it against the live SauceDemo page` | Asks for a missing locator to be verified against the live page, rather than inferred. | Only when a needed locator does not already exist and live browser access is available. |
| `@workspace generate a new scenario but do not create duplicate steps or locators` | Requests a reuse-first scenario and avoids unnecessary step or locator additions. | When adding a scenario to an existing feature. |
| `/explain how src/features/ui/inventory.feature is converted into generated Playwright tests` | Requests an explanation of the feature-to-generated-test flow. | Understanding the BDD generation pipeline. |

### Recommended BDD conversion prompt

Paste the scenario after this prompt:

```text
Convert the selected BDD scenario following BDDToPWConversionGuide.md.
Reuse existing steps and locator keys first.
Live-verify every missing locator and provide primary and fallback selectors.
Do not add duplicate steps.
Run bddgen and execute the scenario in isolation.
Do not modify the application behavior or commit anything.

Scenario:
<paste the Gherkin scenario here>
```

Review any suggested edits and commands before running them. In particular, a locator should not be added based on a guess: verify it against the live application as required by the conversion guide.

## 2. VS Code Copilot slash commands

Slash commands are entered in Copilot Chat. The commands available depend on the installed Copilot extension, VS Code version, and active chat context. Use `/help` or the chat command picker to see what is supported in your installation.

| Slash command | Typical action | Example |
| --- | --- | --- |
| `/explain` | Explains selected code or a named file/concept. | `/explain how storage state is used in playwright.config.ts` |
| `/fix` | Proposes a fix for selected code or an identified error. Review changes carefully to ensure assertions and intended behavior are preserved. | Select a failing step definition, then enter `/fix the locator-key validation error` |
| `/tests` | Suggests or generates tests for selected code. It may not create Playwright-BDD feature scenarios in the exact repository style unless asked. | Select a page-object method, then enter `/tests cover its expected behavior` |
| `/new` | Helps start a new file or implementation, depending on the current Copilot experience. | `/new add an inventory BDD scenario using existing framework steps` |
| `/doc` | Helps draft documentation for selected code or a feature. | `/doc explain how the inventory locators map to the feature steps` |
| `/help` | Displays available chat commands or help for the current interface. | `/help` |

These command descriptions are typical uses, not a guarantee that every command is enabled in every Copilot installation. For framework changes, give the command the relevant file, scenario, or constraints explicitly.

## 3. Repository terminal commands

Run these from the repository root in a terminal. The `npm run` commands are defined in `package.json`; `npx playwright` invokes the installed Playwright CLI.

| Command | Action | Example use |
| --- | --- | --- |
| `npm run bddgen` | Generates Playwright specs from the Gherkin features. It also checks that feature steps can be matched to step definitions. | Run after editing a `.feature` file to catch missing or ambiguous steps. |
| `npm run pw:list` | Runs BDD generation and lists discovered Playwright tests without executing the browser tests. | Check that a new scenario is discovered. |
| `npx playwright test --grep "@TCId-Inv004"` | Runs tests whose titles/tags match the supplied pattern. | Isolate one scenario by its unique tag. |
| `npm run pw:inventory` | Generates BDD tests and runs tests matching the `@inventory` tag. | Validate the inventory test group. |
| `npm run pw:ui` | Generates BDD tests and runs tests matching the `@ui` tag. | Validate the UI test group. |
| `npm run pw:smoke` | Generates BDD tests and runs tests matching the `@smoke` tag. | Run the smoke-tagged test group. |
| `npx playwright test --grep "@TCId-Inv004" --headed` | Runs the matching test with a visible browser window. | Observe the isolated scenario in a browser. |
| `npx playwright show-report` | Opens the HTML report from a prior Playwright test run, if it was generated. | Inspect test details after a run. |
| `git --no-pager status --short` | Shows changed and untracked files without opening a pager. | Check the worktree before handing off changes. |

### Suggested validation sequence

For a changed feature scenario:

```powershell
npm run bddgen
npx playwright test --grep "@TCId-Inv004"
npm run pw:inventory
git --no-pager status --short
```

Replace `@TCId-Inv004` with the scenario's actual tag. If generation or an isolated test fails, inspect the failure before running a broader suite.

For visual debugging of one scenario:

```powershell
npx playwright test --grep "@TCId-Inv004" --headed
```

After a test run that generated an HTML report:

```powershell
npx playwright show-report
```

## 4. Practical Copilot workflow

1. Provide Copilot with the complete Gherkin scenario and ask it to follow `BDDToPWConversionGuide.md`.
2. Ask it to find existing steps and locator keys before editing.
3. Review the proposed feature and locator changes. Confirm expected text and product names against the requirement and application.
4. Run `npm run bddgen`, then run the scenario by its `@TCId-...` tag.
5. Run the relevant group, such as `npm run pw:inventory`, if broader regression coverage is needed.
6. Review the diff and run `git --no-pager status --short`. Do not stage or commit unless explicitly requested.

Copilot prompts can assist with the workflow, but they do not replace checking generated output, test results, or live locator evidence.
