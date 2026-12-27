import { expect, type Page } from '@playwright/test';
import BasePage, { type LocatorDef } from './BasePage';
import { saucedemoUrl } from '../utils/testData';

export default class LoginPage extends BasePage {
  static readonly locators = {
    login_username: 'username',
    login_password: 'password',
    login_loginButton: {
      primary: 'login-button-old',
      fallbacks: ['login-button'],
    },
    login_error: 'error',
  } as const satisfies Record<string, LocatorDef>;

  constructor(page: Page) {
    super(page, LoginPage.locators);
  }

  async open(): Promise<void> {
    await this.page.goto(saucedemoUrl);
  }

  async assertLoginFormVisible(): Promise<void> {
    await expect(this.$('login_username')).toBeVisible();
    await expect(this.$('login_password')).toBeVisible();
    await expect(this.$('login_loginButton')).toBeVisible();
  }

  async attemptLogin(username: string, password: string): Promise<void> {
    this.logger.info(`Attempting login for user: ${username}`);
    await this.$('login_username').fill(username);
    await this.$('login_password').fill(password);
    await this.clickByKey('login_loginButton');
    this.logger.info('Login submitted');
  }

  async assertErrorMessage(expectedText: string | RegExp): Promise<void> {
    await expect(this.$('login_error')).toBeVisible();
    await expect(this.$('login_error')).toContainText(expectedText);
  }
}
