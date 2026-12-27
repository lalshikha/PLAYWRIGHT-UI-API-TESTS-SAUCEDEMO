import { Page, Locator, expect } from '@playwright/test';
import logger from '../utils/logger';
import { compareWithBaseline, VisualCompareOptions } from '../utils/visualCompare';

export type LocatorDef =
  | string
  | {
      primary: string;
      fallbacks?: string[];
    };

type PageShotOptions = Parameters<Page['screenshot']>[0];
type LocatorShotOptions = Parameters<Locator['screenshot']>[0];

export default abstract class BasePage {
  protected readonly page: Page;
  protected readonly logger = logger;
  protected readonly locators: Record<string, LocatorDef>;

  constructor(page: Page, locators: Record<string, LocatorDef> = {}) {
    this.page = page;
    this.locators = locators;
    this.logger.info(`${this.constructor.name} initialized`);
  }

  // --------------------------
  // Locator resolution
  // --------------------------

  protected resolveRawLocator(raw: string): Locator {
    if (raw.startsWith('css:')) return this.page.locator(raw.slice(4));
    if (raw.startsWith('id:')) return this.page.locator(`#${raw.slice(3)}`);
    if (raw.startsWith('title:')) return this.page.getByTitle(raw.slice(6));
    if (raw.startsWith('text:')) return this.page.getByText(raw.slice(5), { exact: true });

    if (raw.startsWith('role:')) {
      const [rolePart, ...nameParts] = raw.slice(5).split('|');
      const role = rolePart?.trim() as Parameters<Page['getByRole']>[0];
      const name = nameParts.join('|').trim();
      if (!role) throw new Error(`Invalid role locator: ${raw}`);
      return this.page.getByRole(role, name ? { name } : undefined);
    }

    return this.page.locator(`[data-test="${raw}"]`);
  }

  protected getLocatorCandidates(key: string): string[] {
    const def = this.locators[key];
    if (!def) {
      throw new Error(
        `Locator key "${key}" not found on ${this.constructor.name}. Valid keys: ${Object.keys(this.locators).join(', ')}`
      );
    }
    return typeof def === 'string' ? [def] : [def.primary, ...(def.fallbacks ?? [])];
  }

  /** Native Playwright locator supporting primary + fallback chain via .or(). */
  public $(key: string): Locator {
    const candidates = this.getLocatorCandidates(key).map((raw) => this.resolveRawLocator(raw));
    return candidates.reduce((acc, next) => acc.or(next));
  }

  protected async getWorkingLocatorByKey(key: string, timeoutPerLocator = 800): Promise<Locator> {
    const candidates = this.getLocatorCandidates(key);
    const errors: string[] = [];

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      const locator = this.resolveRawLocator(candidate);
      try {
        await locator.waitFor({ state: 'visible', timeout: timeoutPerLocator });
        if (i > 0) {
          this.logger.warn(`Fallback locator used for key "${key}": "${candidate}"`);
        }
        return locator;
      } catch (error) {
        errors.push(`${candidate} => ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    throw new Error(`No locator matched for key "${key}". Tried: ${errors.join(' | ')}`);
  }

  // --------------------------
  // Shared actions & assertions
  // --------------------------

  public async inputInElementByKey(key: string, input: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message).toBeVisible();
    await locator.fill(input);
  }

  public async clickByKey(key: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message).toBeVisible();
    await locator.click();
  }

  public async assertVisibleByKey(key: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message).toBeVisible();
  }

  public async assertElementByTextIsVisible(
    text: string | RegExp,
    exact?: boolean,
    message?: string
  ): Promise<void> {
    await expect(this.page.getByText(text, exact !== undefined ? { exact } : undefined), message).toBeVisible();
  }

  public async assertElementByTextIsNotVisible(
    text: string | RegExp,
    exact?: boolean,
    message?: string
  ): Promise<void> {
    await expect(this.page.getByText(text, exact !== undefined ? { exact } : undefined), message).not.toBeVisible();
  }

  public async assertContainsTextByKey(
    key: string,
    expectedText: string | RegExp,
    message?: string
  ): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message).toContainText(expectedText);
  }

  public async assertNotContainsTextByKey(
    key: string,
    unexpectedText: string | RegExp,
    message?: string
  ): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message).not.toContainText(unexpectedText);
  }

  public async assertClickableLinkByKey(key: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await locator.scrollIntoViewIfNeeded();
    await expect(locator, message ?? `Expected "${key}" to be visible`).toBeVisible();
    await expect(locator, message ?? `Expected "${key}" to be enabled`).toBeEnabled();
    await expect(locator, message ?? `Expected "${key}" to be an anchor link`).toHaveJSProperty('tagName', 'A');
    await expect(locator, message ?? `Expected "${key}" to have href`).toHaveAttribute('href', /.+/);
  }

  public async assertClickableByKey(key: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    await expect(locator, message ?? `Expected "${key}" to be clickable`).toBeEnabled();
  }

  public async assertNotClickableByKey(key: string, message?: string): Promise<void> {
    const locator = await this.getWorkingLocatorByKey(key);
    const tagName = await locator.evaluate((el) => el.tagName);
    const isInteractive = ['BUTTON', 'A', 'INPUT'].includes(tagName);
    expect(isInteractive, message ?? `Expected "${key}" to not be clickable`).toBeFalsy();
  }

  // --------------------------
  // Visual compare
  // --------------------------

  protected visualDefaults(): VisualCompareOptions {
    return {
      threshold: 0.1,
      maxDiffPixels: -1,
      maxDiffPixelRatio: 0.001,
      maxSizeDiffPixels: 0,
      includeAA: false,
      alpha: 0.1,
    };
  }

  async assertPageScreenshot(
    snapshotFileName: string,
    visualOpts?: VisualCompareOptions,
    shotOpts?: PageShotOptions
  ): Promise<void> {
    const options: VisualCompareOptions = { ...this.visualDefaults(), ...(visualOpts ?? {}) };
    const buffer = await this.page.screenshot({
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      ...shotOpts,
    });
    await compareWithBaseline({ screenshotBuffer: buffer, snapshotFileName, options });
  }

  async assertElementScreenshot(
    element: Locator,
    snapshotFileName: string,
    visualOpts?: VisualCompareOptions,
    shotOpts?: LocatorShotOptions
  ): Promise<void> {
    const options: VisualCompareOptions = { ...this.visualDefaults(), ...(visualOpts ?? {}) };
    await element.waitFor({ state: 'visible' });
    const buffer = await element.screenshot({
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      ...shotOpts,
    });
    await compareWithBaseline({ screenshotBuffer: buffer, snapshotFileName, options });
  }
}
