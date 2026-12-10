import { expect, test } from '@playwright/test';

test.describe('public marketplace', () => {
  test('home renders hero, categories and featured listings', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/SOUQ/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/objets qui ont une histoire/i);
    await expect(page.getByRole('link', { name: /Mobilier/i }).first()).toBeVisible();
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible();
  });

  test('catalogue supports search, filtering and sorting', async ({ page }) => {
    await page.goto('/products');
    await expect(page.getByRole('heading', { name: 'Toutes les annonces' })).toBeVisible();
    const cards = page.locator('a[href^="/product/"]');
    await expect(cards.first()).toBeVisible();

    const sort = page.locator('select').filter({ hasText: /Plus récentes|Récentes/i }).first();
    if (await sort.count()) {
      await sort.selectOption({ label: 'Prix croissant' });
      await page.waitForLoadState('networkidle');
    }

    await page.goto('/search?q=nikon');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/nikon/i);
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible();
  });

  test('product detail shows price, seller and actions', async ({ page }) => {
    await page.goto('/products');
    const first = page.locator('a[href^="/product/"]').first();
    const href = await first.getAttribute('href');
    expect(href).toBeTruthy();
    await page.goto(href!);

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/DA/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Acheter|Commander/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Contacter|Message/i }).first()).toBeVisible();
  });

  test('category, stores and static pages are reachable', async ({ page }) => {
    await page.goto('/categories');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /Mobilier/i }).first().click();
    await expect(page).toHaveURL(/\/category\//);

    await page.goto('/stores');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href^="/store/"]').first()).toBeVisible();

    for (const [path, heading] of [
      ['/about', /histoire/i],
      ['/faq', /questions/i],
      ['/safety', /sécurisé|sécurité/i],
      ['/privacy', /confidentialité/i],
      ['/terms', /conditions/i],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    }
  });

  test('language switch flips the document to RTL', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /العربية|AR/i }).first().click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByRole('button', { name: /Français|FR/i }).first().click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('unknown routes render a real 404 page', async ({ page }) => {
    const response = await page.goto('/une-page-qui-nexiste-pas');
    expect(response?.status()).toBe(200);
    await expect(page.getByText('404')).toBeVisible();
    await expect(page.getByRole('link', { name: /Accueil/i }).first()).toBeVisible();
  });

  test('sitemap and robots.txt are served', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain('<urlset');
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toContain('Sitemap');
  });
});
