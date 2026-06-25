import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from '../../../utils/base';
import { Urls } from '../../../utils/testData';
import { Credentials } from '../../../utils/credentials';

/**
 * Cloud app login (app.flycommerce.com) — React surface (§3.1).
 * Success signal: the "My Stores" heading.
 */
export class CloudLogin extends BasePage {
  private readonly loginUrl = `${Urls.cloudUrl}/login`;
  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly signInButton: Locator;
  private readonly myStoresHeading: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.getByRole('textbox', { name: 'Enter your email' });
    this.passwordInput = page.getByRole('textbox', { name: 'Write your password' });
    this.signInButton = page.getByRole('button', { name: 'Sign In', exact: true });
    this.myStoresHeading = page.getByRole('heading', { name: 'My Stores' });
  }

  async goto(): Promise<void> {
    await this.page.goto(this.loginUrl);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async login(creds: Credentials): Promise<void> {
    await this.emailInput.fill(creds.email);
    await this.passwordInput.fill(creds.password);
    await this.signInButton.click();
  }

  async assertLoggedIn(): Promise<void> {
    await expect(this.myStoresHeading).toBeVisible({ timeout: 30_000 });
  }
}
