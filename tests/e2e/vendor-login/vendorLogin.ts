import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from '../../../utils/base';
import { Urls } from '../../../utils/testData';
import { Credentials } from '../../../utils/credentials';

/**
 * Vendor login (`/vendor/login`) — React SPA (§3.1).
 * May show a privacy-policy "Accept" gate first. Success signal: URL → `/vendor`.
 */
export class VendorLogin extends BasePage {
  private readonly loginUrl = `${Urls.vendorUrl}/login`;
  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly signInButton: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.locator('#login-email');
    this.passwordInput = page.locator('#login-password');
    this.signInButton = page.locator('button[type="submit"]');
  }

  async goto(): Promise<void> {
    await this.page.goto(this.loginUrl);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async login(creds: Credentials): Promise<void> {
    await this.emailInput.fill(creds.email);
    await this.passwordInput.fill(creds.password);
    await this.acceptPrivacyPolicyIfPresent();
    await this.signInButton.click();
  }

  async assertLoggedIn(): Promise<void> {
    await this.page.waitForURL(/\/vendor\/?$/, { timeout: 30_000 });
    await expect(this.page).toHaveURL(/\/vendor\/?$/);
  }
}
