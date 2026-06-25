import { expect, Page } from '@playwright/test';

/**
 * BasePage — shared, robust page-interaction layer every feature object extends.
 *
 * Every interaction waits → asserts visibility → acts. No bare `waitForTimeout`.
 * Generic string-locator helpers are ported from the FlyWP suite; the FlyCommerce-
 * generic helpers below (toast, combobox, chat/announcement, privacy gate, new-tab)
 * absorb the lessons of the V0 suite (§13/§14).
 */
export class BasePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  // ── Generic robustness helpers (ported) ─────────────────────────────────────

  async assertionValidate(locator: string): Promise<void> {
    await expect(this.page.locator(locator)).toBeVisible();
  }

  async validateAndClick(locator: string): Promise<void> {
    const element = this.page.locator(locator);
    await expect(element).toBeVisible({ timeout: 30_000 });
    await element.click();
  }

  async validateAndClickByText(text: string): Promise<void> {
    const element = this.page.getByText(text);
    await expect(element).toBeVisible();
    await element.click();
  }

  async validateAndGetText(locator: string): Promise<string> {
    const element = this.page.locator(locator);
    await expect(element).toBeVisible();
    return (await element.textContent()) ?? '';
  }

  /** Click the first visible match for a locator that resolves to several elements. */
  async validateAndClickAny(locator: string): Promise<void> {
    const elements = this.page.locator(locator);
    const count = await elements.count();
    for (let i = 0; i < count; i++) {
      const element = elements.nth(i);
      if (await element.isVisible()) {
        await element.click();
        return;
      }
    }
    throw new Error(`No visible elements found for locator: ${locator}`);
  }

  async validateAndFillStrings(locator: string, value: string): Promise<void> {
    const element = this.page.locator(locator);
    await expect(element).toBeVisible();
    await element.fill(value);
  }

  async validateAndFillNumbers(locator: string, value: number): Promise<void> {
    const element = this.page.locator(locator);
    await expect(element).toBeVisible();
    await element.fill(value.toString());
  }

  async validateAndCheckBox(locator: string): Promise<void> {
    const element = this.page.locator(locator);
    await expect(element).toBeVisible();
    await element.check();
  }

  async waitforLocator(locator: string, options: { timeout: number }): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.page.locator(locator).waitFor({ state: 'visible', ...options });
  }

  async waitforLocatorAndClick(locator: string): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    const element = this.page.locator(locator);
    await element.waitFor({ state: 'visible' });
    await element.click();
  }

  async matchToastNotifications(extractedToast: string, matchWithToast: string): Promise<void> {
    expect(matchWithToast).toContain(extractedToast);
  }

  async validate403ForbiddenPage(): Promise<void> {
    await expect(this.page.getByText('403')).toBeVisible();
    await expect(this.page.getByText(/Forbidden/i)).toBeVisible();
  }

  async validate404NotFoundPage(): Promise<void> {
    await expect(this.page.getByText('404')).toBeVisible();
    await expect(this.page.getByText(/Not Found/i)).toBeVisible();
  }

  // ── FlyCommerce-generic helpers (V0 carry-over) ─────────────────────────────

  /** Assert a toast/snackbar message (commerce is toast-heavy). */
  async expectToast(message: string | RegExp): Promise<void> {
    await expect(this.page.getByText(message)).toBeVisible({ timeout: 15_000 });
  }

  /** `waitForURL` wrapper for navigation assertions. */
  async expectUrl(pattern: string | RegExp): Promise<void> {
    await this.page.waitForURL(pattern);
  }

  /** Close the optional chat widget so it doesn't overlay click targets (absorbs V0 ChatManager). */
  async dismissChatWidgets(): Promise<void> {
    const openChat = this.page.getByRole('button', { name: /chat|open chat/i }).first();
    if (await openChat.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await openChat.click().catch(() => undefined);
      const closeChat = this.page.getByRole('button', { name: /close chat/i }).first();
      await closeChat.click().catch(() => undefined);
    }
  }

  /** Close persistent promo/announcement banners if present. */
  async dismissAnnouncement(): Promise<void> {
    const close = this.page.getByRole('button', { name: /close|dismiss/i }).first();
    if (await close.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await close.click().catch(() => undefined);
    }
  }

  /** Click the storefront/vendor "Accept" privacy-policy gate if it appears (§3.1). */
  async acceptPrivacyPolicyIfPresent(): Promise<void> {
    const accept = this.page.getByRole('button', { name: 'Accept' }).first();
    if (await accept.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await accept.click().catch(() => undefined);
    }
  }

  /** Open a React-Select search dropdown by accessible name, type, and pick an option (§14). */
  async selectFromCombobox(name: string | RegExp, option: string): Promise<void> {
    const combobox = this.page.getByRole('combobox', { name }).first();
    await combobox.click();
    await combobox.fill(option);
    await this.page.getByRole('option', { name: option }).first().click();
  }

  /** Run a trigger that opens a new tab and return the popup Page (multi-tab onboarding, §14). */
  async openInNewTab(trigger: () => Promise<void>): Promise<Page> {
    const [popup] = await Promise.all([this.page.context().waitForEvent('page'), trigger()]);
    await popup.waitForLoadState('domcontentloaded');
    return popup;
  }
}
