import { faker } from '@faker-js/faker';

/**
 * TempMailEmail — gateway client for email-verified registration (§6).
 *
 * Ported from the FlyWP suite. Generates a unique `@flywp.pro` address, then
 * polls the qa-emails gateway for the verification email and extracts the link.
 * The verify-URL regex is retuned for FlyCommerce on the first registration run (§20).
 */

interface EmailSummary {
  id: string;
  subject?: string;
  received_at?: number;
}

interface InboxResult {
  text_content?: string;
  html_content?: string;
}

const REQUEST_HEADERS = {
  Accept: 'application/json',
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
} as const;

export class TempMailEmail {
  private emailAddress = '';
  private readonly apiBaseUrl = process.env.TEMP_MAIL_API_URL ?? 'https://qa-emails.flywp.pro';

  /** Create a fresh, unique inbox address. */
  async createAccount(): Promise<string> {
    const firstName = faker.person.firstName().toLowerCase();
    const lastName = faker.person.lastName().toLowerCase();
    const rand = faker.number.int({ min: 100, max: 999 });
    this.emailAddress = `${firstName}${lastName}${rand}@flywp.pro`;
    return this.emailAddress;
  }

  getEmailAddress(): string {
    if (!this.emailAddress) {
      throw new Error('No email created. Call createAccount() first.');
    }
    return this.emailAddress;
  }

  setEmailAddress(email: string): void {
    this.emailAddress = email;
  }

  getWebUrl(): string {
    return this.apiBaseUrl;
  }

  /**
   * Poll the inbox until the verification email arrives, then return its link.
   * @param searchSubject substring matched against the email subject (case-insensitive)
   * @param timeout total poll window in ms
   */
  async getVerificationLink(searchSubject = 'Verify Email Address', timeout = 60_000): Promise<string> {
    if (!this.emailAddress) {
      throw new Error('No email created. Call createAccount() first.');
    }

    const startTime = Date.now();
    let verificationLink = '';

    while (Date.now() - startTime < timeout) {
      try {
        const emailsRes = await fetch(`${this.apiBaseUrl}/emails/${this.emailAddress}`, {
          headers: REQUEST_HEADERS,
        });
        if (!emailsRes.ok) {
          await this.wait();
          continue;
        }

        const emailsData = (await emailsRes.json()) as { success?: boolean; result?: EmailSummary[] };
        const inbox = emailsData.result ?? [];

        if (emailsData.success && inbox.length > 0) {
          const sorted = [...inbox].sort((a, b) => (b.received_at ?? 0) - (a.received_at ?? 0));
          const target =
            sorted.find((e) => e.subject?.toLowerCase().includes(searchSubject.toLowerCase())) ?? sorted[0];

          const inboxRes = await fetch(`${this.apiBaseUrl}/inbox/${target.id}`, { headers: REQUEST_HEADERS });
          if (!inboxRes.ok) {
            await this.wait();
            continue;
          }

          const inboxData = (await inboxRes.json()) as { success?: boolean; result?: InboxResult };
          if (inboxData.success && inboxData.result) {
            verificationLink = this.extractVerifyLink(inboxData.result);
            if (verificationLink) break;
          }
        }
      } catch {
        // transient gateway error — retry within the poll window
      }
      await this.wait();
    }

    if (!verificationLink) {
      throw new Error(`Verification email not received within ${timeout / 1000} seconds`);
    }
    return verificationLink;
  }

  /** Pull a verify link from the email body — prefers a `/email/verify/` URL, falls back to any `verify` link. */
  private extractVerifyLink(result: InboxResult): string {
    const text = result.text_content ?? '';
    const html = result.html_content ?? '';

    const textVerify = text.match(/(https?:\/\/[^\s]*\/email\/verify\/[^\s]*)/i)?.[1];
    if (textVerify) return textVerify;
    const textAny = text.match(/(https?:\/\/[^\s]*verify[^\s]*)/i)?.[1];
    if (textAny) return textAny;

    const htmlVerify = html.match(/href=["']([^"']*\/email\/verify\/[^"']*)["']/i)?.[1];
    if (htmlVerify) return htmlVerify;
    const htmlAny = html.match(/href=["']([^"']*verify[^"']*)["']/i)?.[1];
    return htmlAny ?? '';
  }

  private async wait(ms = 5_000): Promise<void> {
    await new Promise((r) => setTimeout(r, ms));
  }
}
