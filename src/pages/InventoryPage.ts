import { expect, type Page } from '@playwright/test';
import BasePage, { type LocatorDef } from './BasePage';
import { saucedemoInventoryUrl } from '../utils/testData';

export default class InventoryPage extends BasePage {
  static readonly locators = {
    // Header / Navigation
    inventory_headerContainer: 'header-container',
    inventory_primaryHeader: 'primary-header',
    inventory_secondaryHeader: 'secondary-header',
    inventory_openMenu: 'open-menu',
    inventory_closeMenu: 'close-menu',
    inventory_hamburgerMenu: 'role:button|Open Menu',
    inventory_allItemsLink: 'inventory-sidebar-link',
    inventory_aboutLink: 'about-sidebar-link',
    inventory_logoutLink: 'logout-sidebar-link',
    inventory_resetAppStateLink: 'reset-sidebar-link',
    inventory_shoppingCartLink: 'shopping-cart-link',

    // Title & Sorting
    inventory_pageTitle: 'text:Products',
    inventory_title: 'title',
    inventory_productSortContainer: 'product-sort-container',
    inventory_activeOption: 'active-option',

    // Product Container
    inventory_page: 'inventory-container',
    inventory_container: 'inventory-container',
    inventory_list: 'inventory-list',
    inventory_item: 'inventory-item',

    // Sauce Labs Backpack
    inventory_backpackImgLink: 'item-4-img-link',
    inventory_backpackImg: 'inventory-item-sauce-labs-backpack-img',
    inventory_backpackTitleLink: 'item-4-title-link',
    inventory_backpackPrice:
      'css:[data-test="inventory-list"] > [data-test="inventory-item"]:nth-child(1) [data-test="inventory-item-price"]',
    inventory_addToCartButton: 'add-to-cart-sauce-labs-backpack',

    // Sauce Labs Bike Light
    inventory_bikeLightImgLink: 'item-0-img-link',
    inventory_bikeLightImg: 'inventory-item-sauce-labs-bike-light-img',
    inventory_bikeLightTitleLink: 'item-0-title-link',
    inventory_bikeLightPrice:
      'css:[data-test="inventory-list"] > [data-test="inventory-item"]:nth-child(2) [data-test="inventory-item-price"]',
    inventory_bikeLightAddToCart: 'add-to-cart-sauce-labs-bike-light',

    // Sauce Labs Bolt T-Shirt
    inventory_boltTShirtImgLink: 'item-1-img-link',
    inventory_boltTShirtImg: 'inventory-item-sauce-labs-bolt-t-shirt-img',
    inventory_boltTShirtTitleLink: 'item-1-title-link',
    inventory_boltTShirtPrice: {
      primary: 'css:[data-test="inventory-list"] > [data-test="inventory-item"]:nth-child(3) [data-test="inventory-item-price"]',
      fallbacks: ['text:$15.99'],
    },
    inventory_boltTShirtAddToCart: 'add-to-cart-sauce-labs-bolt-t-shirt',

    // Sauce Labs Fleece Jacket
    inventory_fleecJacketImgLink: 'item-5-img-link',
    inventory_fleecJacketImg: 'inventory-item-sauce-labs-fleece-jacket-img',
    inventory_fleecJacketTitleLink: 'item-5-title-link',
    inventory_fleecJacketAddToCart: 'add-to-cart-sauce-labs-fleece-jacket',

    // Sauce Labs Onesie
    inventory_onesieImgLink: 'item-2-img-link',
    inventory_onesieImg: 'inventory-item-sauce-labs-onesie-img',
    inventory_onesieTitleLink: 'item-2-title-link',
    inventory_onesieAddToCart: 'add-to-cart-sauce-labs-onesie',

    // Test.allTheThings() T-Shirt (Red)
    inventory_redTShirtImgLink: 'item-3-img-link',
    inventory_redTShirtImg: 'inventory-item-test.allthethings()-t-shirt-(red)-img',
    inventory_redTShirtTitleLink: 'item-3-title-link',
    inventory_redTShirtAddToCart: 'add-to-cart-test.allthethings()-t-shirt-(red)',

    // Footer
    inventory_footer: 'footer',
    inventory_socialTwitter: 'social-twitter',
    inventory_socialFacebook: 'social-facebook',
    inventory_socialLinkedin: 'social-linkedin',
    inventory_footerCopy: 'footer-copy',
  } as const satisfies Record<string, LocatorDef>;

  constructor(page: Page) {
    super(page, InventoryPage.locators);
  }

  async open(): Promise<void> {
    await this.page.goto(saucedemoInventoryUrl);
  }

  async assertLoaded(expectedItemCount = 6): Promise<void> {
    await expect(this.$('inventory_page')).toBeVisible();
    await expect(this.$('inventory_title')).toHaveText('Products');
    await expect(this.$('inventory_item')).toHaveCount(expectedItemCount);
    await expect(this.$('inventory_shoppingCartLink')).toBeVisible();
  }

  async addBackpackToCart(): Promise<void> {
    await this.clickByKey('inventory_addToCartButton');
  }

  async logout(): Promise<void> {
    await this.$('inventory_hamburgerMenu').click();
    await this.$('inventory_logoutLink').click();
  }
}
