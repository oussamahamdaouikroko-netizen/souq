import { expect, test } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Souq!Demo2026';

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel(/E-mail/i).fill(email);
  await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: /^Connexion/i }).click();
  await expect(page).toHaveURL(/\/account|\/seller|\/admin/);
}

test.describe('seller workspace', () => {
  test('seller dashboard shows real store metrics', async ({ page }) => {
    await login(page, 'boutique.casbah@souq.dz');
    await page.goto('/seller');
    await expect(page.getByRole('heading', { name: /Atelier Casbah/i })).toBeVisible();
    await expect(page.getByText(/Vues/i).first()).toBeVisible();
    await expect(page.getByText(/Commandes|Annonces actives/i).first()).toBeVisible();
  });

  test('publishes a new listing with an uploaded photo', async ({ page }) => {
    await login(page, 'boutique.casbah@souq.dz');
    await page.goto('/seller/listings/new');
    const title = `Lampe en laiton E2E ${Date.now()}`;
    await page.getByLabel(/Titre/i).fill(title);
    await page.getByLabel(/Description/i).fill('Lampe en laiton restaurée, électrification neuve, abat-jour en lin écru. Pièce unique de notre atelier.');
    await page.getByLabel(/Catégorie/i).selectOption({ index: 1 });
    await page.getByLabel(/État/i).selectOption('good');
    await page.getByLabel(/Prix/i).fill('18500');
    await page.getByLabel(/Ville/i).fill('Alger');
    await page.getByLabel(/Wilaya/i).selectOption('Alger');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'lampe.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
    });
    await expect(page.locator('img[src^="/api/uploads/"]')).toBeVisible();
    await page.getByRole('button', { name: /Publier l’annonce|Publier/i }).click();
    await expect(page).toHaveURL(/\/seller\/listings/);
    await expect(page.getByText(title)).toBeVisible();
  });

  test('seller can review orders and store settings', async ({ page }) => {
    await login(page, 'boutique.casbah@souq.dz');
    await page.goto('/seller/orders');
    await expect(page.getByRole('heading', { name: /Commandes/i })).toBeVisible();
    await page.goto('/seller/settings');
    await expect(page.getByLabel(/Nom de la boutique/i)).toHaveValue('Atelier Casbah');
    await page.goto('/seller/stats');
    await expect(page.getByRole('heading', { name: /Statistiques/i })).toBeVisible();
  });
});

test.describe('administration', () => {
  test('admin dashboard and moderation queues load', async ({ page }) => {
    await login(page, 'admin@souq.dz');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Administration SOUQ' })).toBeVisible();
    await expect(page.getByText('Utilisateurs').first()).toBeVisible();

    await page.goto('/admin/users');
    await expect(page.getByRole('heading', { name: 'Utilisateurs' })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    await page.goto('/admin/listings');
    await expect(page.getByRole('heading', { name: 'Annonces' })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    await page.goto('/admin/reports');
    await expect(page.getByRole('heading', { name: 'Signalements' })).toBeVisible();
  });

  test('admin resolves a report with a resolution note', async ({ page }) => {
    await login(page, 'admin@souq.dz');
    await page.goto('/admin/reports');
    const resolve = page.getByRole('button', { name: /Résoudre/i }).first();
    if (!(await resolve.count())) test.skip(true, 'no open report in this dataset');
    await resolve.click();
    await page.getByLabel(/Note de résolution/i).fill('Vérifié par l’équipe modération E2E.');
    await page.getByRole('button', { name: /Confirmer/i }).click();
    await expect(page.getByText(/Vérifié par l’équipe modération E2E/i).first()).toBeVisible();
  });

  test('admin updates site settings and reads the audit log', async ({ page }) => {
    await login(page, 'admin@souq.dz');
    await page.goto('/admin/settings');
    const announcement = page.locator('textarea').first();
    await announcement.fill('Annonce de test E2E — paiement convenu directement avec le vendeur.');
    await page.getByRole('button', { name: /Enregistrer/i }).first().click();
    await expect(page.getByText(/enregistr/i).first()).toBeVisible();

    await page.goto('/admin/logs');
    await expect(page.getByRole('heading', { name: /Journal/i })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    await page.goto('/admin/messages');
    await expect(page.getByRole('heading', { name: /Boîte de réception/i })).toBeVisible();
  });
});
