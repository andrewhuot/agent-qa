import type { PlaywrightPage } from '../types';
/**
 * Capture a screenshot and store it with metadata.
 */
export declare function captureScreenshot(page: PlaywrightPage, resultId: string, label: string): Promise<string>;
/**
 * Get all screenshots for a test result.
 */
export declare function getScreenshotsForResult(resultId: string): unknown[];
//# sourceMappingURL=screenshots.d.ts.map