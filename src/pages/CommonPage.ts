import type { Locator, Page } from '@playwright/test';
import BasePage from './BasePage';
import { L } from '../config/config_locators';
import { asLocatorKey } from '../utils/asLocatorKey';

function ensurePng(name: string): string {
  return name.toLowerCase().endsWith('.png') ? name : `${name}.png`;
}

export default class CommonPage extends BasePage {
  constructor(page: Page) {
    super(page, L);
  }

  async assertVisualPage(pageName: string): Promise<void> {
    const snapshot = ensurePng(`pageUnderTest_${pageName.trim().toLowerCase()}`);
    await this.assertPageScreenshot(snapshot);
  }

  async assertVisualElement(locatorKeyText: string): Promise<void> {
    const locatorKey = asLocatorKey(locatorKeyText);
    const snapshot = ensurePng(`elementUnderTest_${String(locatorKey).toLowerCase()}`);
    const locator: Locator = await this.getWorkingLocatorByKey(locatorKey);
    await this.assertElementScreenshot(locator, snapshot);
  }
}
