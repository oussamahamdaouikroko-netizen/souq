import { expect, test } from '@playwright/test';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Souq!Demo2026';

test.describe('authentication & access control', () => {
  test('logs in with a demo buyer account and opens the dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/E-mail/i).fill('amina@souq.dz');
    await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: /^Connexion/i }).click();

    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByRole('heading', { name: /Bonjour, Amina/i })).toBeVisible();
    await expect(page.getByText(/Mes achats/i).first()).toBeVisible();
  });

  test('rejects a wrong password with a server message', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/E-mail/i).fill('amina@souq.dz');
    await page.getByLabel(/Mot de passe/i).fill('NotThePassword1');
    await page.getByRole('button', { name: /^Connexion/i }).click();
    await expect(page.locator('[role="alert"], .text-clay-dark').first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('redirects anonymous users to login and back to the requested page', async ({ page }) => {
    await page.goto('/account/favorites');
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel(/E-mail/i).fill('amina@souq.dz');
    await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: /^Connexion/i }).click();
    await expect(page).toHaveURL(/\/account\/favorites/);
  });

  test('a signed-in buyer cannot reach the admin area', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/E-mail/i).fill('amina@souq.dz');
    await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: /^Connexion/i }).click();
    await page.goto('/admin');
    await expect(page.getByText('Accès refusé')).toBeVisible();
  });

  test('registers a brand new account and lands on the account dashboard', async ({ page }) => {
    const email = `e2e.${Date.now()}@souq.dz`;
    await page.goto('/register');
    await page.getByLabel(/Nom complet/i).fill('Test E2E');
    await page.getByLabel(/^E-mail/i).fill(email);
    await page.getByLabel(/Téléphone/i).fill('0551234567');
    await page.getByLabel(/^Mot de passe/i).fill('Souq!E2E2026');
    await page.getByLabel(/Confirmer/i).fill('Souq!E2E2026');
    await page.getByRole('checkbox').last().check();
    await page.getByRole('button', { name: /Créer mon compte|Créer un compte/i }).click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByRole('heading', { name: /Bonjour, Test/i })).toBeVisible();
  });

  test('logs out and protects the account area again', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/E-mail/i).fill('amina@souq.dz');
    await page.getByLabel(/Mot de passe/i).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: /^Connexion/i }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.getByRole('button', { name: /Déconnexion|Mon compte/i }).first().click();
    const logout = page.getByRole('menuitem', { name: /Déconnexion/i }).or(page.getByRole('button', { name: /Déconnexion/i }));
    if (await logout.count()) await logout.first().click();

    await page.goto('/account');
    await expect(page).toHaveURL(/\/login/);
  });
});
