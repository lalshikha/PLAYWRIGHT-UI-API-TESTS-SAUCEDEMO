import type { LocatorDef } from '../pages/BasePage';
import LoginPage from '../pages/LoginPage';
import InventoryPage from '../pages/InventoryPage';

export type { LocatorDef };

// Composed directly from page classes—no duplicate definitions, no separate locator files.
export const L = {
  ...LoginPage.locators,
  ...InventoryPage.locators,
} as const satisfies Record<string, LocatorDef>;

export type LocatorKey = keyof typeof L;
