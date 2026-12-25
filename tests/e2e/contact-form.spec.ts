import { expect, test, type Page } from '../helpers/test';
import { expectNoViolations, expectTheme } from '../helpers/a11y';
import { waitForHydration } from '../helpers/hydration';
import { startInTheme } from '../helpers/theme';

const SENT = "Message sent. I'll reply by email.";

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-e2e-client': crypto.randomUUID() });
});

// The Email section is also labelled "Email", so match textboxes only.
function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true });
}

async function fillValid(page: Page, message = 'Hello, this is a test message.') {
  await field(page, 'Name').fill('Test Sender');
  await field(page, 'Email').fill('sender@example.com');
  await field(page, 'Message').fill(message);
}

async function open(page: Page) {
  await page.goto('/contact');
  await waitForHydration(page);
}

test('labels are visible and fields are required', async ({ page }) => {
  await open(page);
  for (const label of ['Name', 'Email', 'Message']) {
    await expect(field(page, label)).toBeVisible();
    await expect(field(page, label)).toHaveAttribute('required', '');
  }
  const honeypot = page.locator('input[name="website"]');
  await expect(honeypot).toHaveAttribute('tabindex', '-1');
  await expect(honeypot.locator('xpath=ancestor::*[@aria-hidden="true"]')).toHaveCount(1);
  await field(page, 'Message').focus();
  await page.keyboard.press('Tab');
  await expect(honeypot).not.toBeFocused();
});

test('invalid submit announces errors and focuses the first invalid field', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Check the highlighted fields' }),
  ).toBeVisible();
  const name = field(page, 'Name');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  const [errorId] = (await name.getAttribute('aria-describedby'))!.split(' ');
  await expect(page.locator(`[id="${errorId}"]`)).toHaveText('Enter your name.');
  await expect(name).toBeFocused();
});

test('invalid submit keeps what was typed', async ({ page }) => {
  await open(page);
  await field(page, 'Name').fill('Test Sender');
  await field(page, 'Email').fill('not-an-email');
  await field(page, 'Message').fill('Hello, this is a test message.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(field(page, 'Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, 'Name')).toHaveValue('Test Sender');
  await expect(field(page, 'Email')).toHaveValue('not-an-email');
  await expect(field(page, 'Message')).toHaveValue('Hello, this is a test message.');
});

test('valid submit announces success and clears the form', async ({ page }) => {
  await open(page);
  await fillValid(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status').filter({ hasText: SENT })).toBeVisible();
  for (const label of ['Name', 'Email', 'Message']) {
    await expect(field(page, label)).toHaveValue('');
  }
});

test('a keyboard submit keeps focus on the button', async ({ page }) => {
  await open(page);
  await fillValid(page);
  const button = page.getByRole('button', { name: 'Send message' });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: SENT })).toBeVisible();
  await expect(button).toBeFocused();
});

// Only a successful send clears the form, so the emptied Name field marks this send as settled
// (the previous send's success text alone cannot tell sends apart).
async function sendAndSettle(page: Page) {
  await fillValid(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(field(page, 'Name')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
}

test('sixth message within ten minutes is refused', async ({ page }) => {
  await open(page);
  for (let i = 0; i < 5; i++) {
    await sendAndSettle(page);
  }
  await fillValid(page, 'The sixth message, kept after the refusal.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Too many messages. Try again in a few minutes, or email me directly.' }),
  ).toBeVisible();
  await expect(field(page, 'Message')).toHaveValue('The sixth message, kept after the refusal.');
  await expect(field(page, 'Name')).toHaveValue('Test Sender');
});

test('a second success on the same page is announced again', async ({ page }) => {
  await open(page);
  const status = page.getByRole('region', { name: 'Send a message' }).getByRole('status');
  await sendAndSettle(page);
  await expect(status).toHaveText(SENT);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/contact', async (route) => {
    await held;
    await route.continue();
  });
  await fillValid(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  try {
    await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    await expect(status).toHaveText('');
  } finally {
    release();
  }
  await expect(status).toHaveText(SENT);
});

test('mail failure is announced and keeps what was typed', async ({ page }) => {
  await open(page);
  const message = 'This contains e2e-mailer-failure to force an error.';
  await fillValid(page, message);
  await page.getByRole('button', { name: 'Send message' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Your message could not be sent.' });
  await expect(alert).toContainText('Email me directly at');
  await expect(alert).toContainText('@');
  await expect(field(page, 'Name')).toHaveValue('Test Sender');
  await expect(field(page, 'Email')).toHaveValue('sender@example.com');
  await expect(field(page, 'Message')).toHaveValue(message);
});

test('no horizontal overflow at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('works without JavaScript', async ({ page }) => {
    await page.goto('/contact');
    await fillValid(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('status').filter({ hasText: SENT })).toBeVisible();
  });
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    test('error state has no WCAG violations', async ({ page }, testInfo) => {
      await startInTheme(page, theme);
      await open(page);
      await expectTheme(page, theme);
      await page.getByRole('button', { name: 'Send message' }).click();
      await expect(
        page.getByRole('alert').filter({ hasText: 'Check the highlighted fields' }),
      ).toBeVisible();
      await expectNoViolations(page, testInfo);
    });
  });
}

// C66: from 1024 px the form is two columns, the message beside the rest, each label above its field.
for (const [width, beside, columns] of [
  [390, false, 1],
  [800, true, 1],
  [1280, false, 2],
] as const) {
  test(`at ${width} px labels sit ${beside ? 'beside' : 'above'} their fields, in ${columns} column${columns > 1 ? 's' : ''}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    const label = (await page.locator('label[for="contact-email"]').boundingBox())!;
    const email = (await field(page, 'Email').boundingBox())!;
    const message = (await field(page, 'Message').boundingBox())!;
    expect(label.x + label.width <= email.x, 'label beside field').toBe(beside);
    expect(label.y + label.height <= email.y, 'label above field').toBe(!beside);
    expect(message.x >= email.x + email.width, 'message beside the rest').toBe(columns === 2);
  });
}

test('each field has a hint, and the email field asks for an email keyboard', async ({ page }) => {
  await open(page);
  for (const label of ['Name', 'Email', 'Message']) {
    await expect(field(page, label)).toHaveAccessibleDescription(/\S/);
  }
  await expect(field(page, 'Email')).toHaveAttribute('inputmode', 'email');
  await expect(field(page, 'Email')).toHaveAttribute('autocapitalize', 'none');
});

test('a field is checked when it loses focus and cleared once fixed', async ({ page }) => {
  await open(page);
  const email = field(page, 'Email');
  await email.fill('not-an-email');
  await field(page, 'Message').focus();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toHaveAccessibleDescription(/^Enter a valid email address\./);
  await email.fill('sender@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid');
});

test('an untouched empty field is not flagged on blur', async ({ page }) => {
  await open(page);
  await field(page, 'Name').focus();
  await field(page, 'Email').focus();
  await expect(field(page, 'Name')).not.toHaveAttribute('aria-invalid');
});

test('the message counter tracks typing and resets after a send', async ({ page }) => {
  await open(page);
  const count = page.getByTestId('message-count');
  await expect(count).toHaveText('0 / 5,000');
  await fillValid(page);
  await expect(count).toHaveText('30 / 5,000');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status').filter({ hasText: SENT })).toBeVisible();
  await expect(count).toHaveText('0 / 5,000');
});

test('the email field drops spaces and lowercases the domain', async ({ page }) => {
  await open(page);
  const email = field(page, 'Email');
  await email.pressSequentially('Sender @ Example.COM');
  await expect(email).toHaveValue('Sender@Example.COM');
  await field(page, 'Message').focus();
  await expect(email).toHaveValue('Sender@example.com');
});
