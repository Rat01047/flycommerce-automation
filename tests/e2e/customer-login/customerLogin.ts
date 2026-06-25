import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from '../../../utils/base';
import { Urls } from '../../../utils/testData';
import { Credentials } from '../../../utils/credentials';

/**
 * Customer login (`/login`) — WordPress storefront (§3.1).
 * May show a privacy-policy "Accept" gate first. Success signal: URL → `/customers/account`.
 */
export class CustomerLogin extends BasePage {
  private readonly loginUrl = `${Urls.customerUrl}/login`;
  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly signInButton: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.locator('#reg-email');
    this.passwordInput = page.locator('#login-password');
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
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
    await this.page.waitForURL(/\/customers\/account\/?$/, { timeout: 30_000 });
    await expect(this.page).toHaveURL(/\/customers\/account\/?$/);
  }
}
