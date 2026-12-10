import { expect, test } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Souq!Demo2026';

async function login(page: import('@playwright/test').Page, email = 'amina@souq.dz') {
  await page.goto('/login');
  await page.getByLabel(/E-mail/i).fill(email);
  await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /^Connexion/i }).click();
  await expect(page).toHaveURL(/\/account/);
}

test.describe('buyer journey', () => {
  test('saves a favourite and finds it in the dashboard', async ({ page }) => {
    await login(page);
    await page.goto('/products');
    const first = page.locator('a[href^="/product/"]').first();
    const href = await first.getAttribute('href');
    await page.goto(href!);

    const favourite = page.getByRole('button', { name: /Favori|Ajouter aux favoris/i }).first();
    await favourite.click();
    await expect(page.getByText(/favori/i).first()).toBeVisible();

    await page.goto('/account/favorites');
    await expect(page.getByRole('heading', { name: /favoris/i })).toBeVisible();
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible();
  });

  test('starts a conversation about a listing', async ({ page }) => {
    await login(page);
    await page.goto('/products');
    const href = await page.locator('a[href^="/product/"]').first().getAttribute('href');
    await page.goto(href!);

    await page.getByRole('button', { name: /Contacter|Message/i }).first().click();
    const textarea = page.locator('textarea').first();
    await textarea.fill('Bonjour, est-ce toujours disponible ? Je peux passer demain à Alger.');
    await page.getByRole('button', { name: /Envoyer/i }).click();
    await expect(page.getByText(/Message envoyé|envoyé/i).first()).toBeVisible();

    await page.goto('/account/messages');
    await expect(page.locator('button:has-text("Bonjour")').first()).toBeVisible();
  });

  test('places a cash-on-delivery order and sees it in purchases', async ({ page }) => {
    await login(page, 'karim@souq.dz');
    await page.goto('/products');
    const card = page.locator('a[href^="/product/"]').first();
    await card.click();
    await page.getByRole('button', { name: /Acheter|Commander/i }).click();

    await page.getByLabel(/Nom du destinataire/i).fill('Karim Ziani');
    await page.getByLabel(/Téléphone/i).last().fill('0662781024');
    await page.getByLabel(/Adresse/i).fill('14 boulevard de la Soummam');
    await page.getByLabel(/Ville/i).fill('Oran');
    await page.getByRole('button', { name: /Confirmer la commande|Commander/i }).click();

    await expect(page.getByText(/commande/i).first()).toBeVisible();
    await page.goto('/account/purchases');
    await expect(page.getByRole('heading', { name: /Mes achats/i })).toBeVisible();
    await expect(page.getByText(/SQ-/).first()).toBeVisible();
  });
});
