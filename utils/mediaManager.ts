import { expect, Locator, Page } from '@playwright/test';

/**
 * MediaManager — reusable handler for the WordPress media-library dialog.
 *
 * The FlyCommerce customer storefront is WordPress, so image uploads (brand,
 * collection, product) go through the WP media library. Ported from the V0 suite.
 *
 * Composition pattern (a feature object owns one):
 *   private readonly media = new MediaManager(page);
 *   await this.uploadImageButton.click();   // feature object opens the dialog
 *   await this.media.uploadFromURL(url);    // MediaManager drives the rest
 *
 * Dialog flow: Insert Media → Upload Files → Add from URL → fill URL
 *   → Add media → Attachment Details → Select.
 */
export class MediaManager {
  readonly page: Page;

  private readonly insertMediaHeading: Locator;
  private readonly uploadFilesButton: Locator;
  private readonly addFromURLButton: Locator;
  private readonly urlInput: Locator;
  private readonly addMediaButton: Locator;
  private readonly attachmentDetailsHeading: Locator;
  private readonly selectButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.insertMediaHeading = page.getByRole('heading', { name: 'Insert Media' });
    this.uploadFilesButton = page.getByRole('button', { name: 'Upload Files' });
    this.addFromURLButton = page.getByRole('button', { name: 'Add from URL' });
    this.urlInput = page.getByRole('textbox', { name: 'https://' });
    this.addMediaButton = page.getByRole('button', { name: 'Add media' });
    this.attachmentDetailsHeading = page.getByRole('heading', { name: 'Attachment Details' });
    this.selectButton = page.getByRole('button', { name: 'Select' });
  }

  /**
   * Complete the media-library upload from a direct image URL.
   * Call AFTER the feature object has clicked the trigger that opens the dialog.
   */
  async uploadFromURL(imageUrl: string): Promise<void> {
    await expect(this.insertMediaHeading).toBeVisible({ timeout: 10_000 });

    await this.uploadFilesButton.click();
    await this.addFromURLButton.click();

    await this.urlInput.fill(imageUrl);
    await this.addMediaButton.click();

    await expect(this.attachmentDetailsHeading).toBeVisible({ timeout: 10_000 });
    await this.selectButton.click();
  }
}
