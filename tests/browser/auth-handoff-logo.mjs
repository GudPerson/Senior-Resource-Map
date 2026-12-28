import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { translateUi } from '../../client/src/lib/i18n.js';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const out = await mkdtemp(path.join(os.tmpdir(), 'carearound-auth-handoff-'));
const server = await createServer({
    root: path.join(repo, 'client'),
    configFile: path.join(repo, 'tests/fixtures/care-map-view-controls/vite.config.mjs'),
    cacheDir: path.join(out, 'vite-cache'),
    server: { host: '127.0.0.1', port: 0, strictPort: false, fs: { allow: [repo] } },
});
let browser;
try {
    await server.listen();
    const base = server.resolvedUrls.local[0];
    browser = await chromium.launch();
    for (const [locale, reduced, viewport] of [
        ['en', false, { width: 390, height: 844 }],
        ['ms', true, { width: 1440, height: 900 }],
    ]) {
        const page = await browser.newPage({ viewport, reducedMotion: reduced ? 'reduce' : 'no-preference' });
        await page.addInitScript(value => localStorage.setItem('carearound_locale', value), locale);
        let finishRefresh;
        const sessionReady = new Promise(resolve => { finishRefresh = resolve; });
        await page.route('**/*', async route => {
            const url = new URL(route.request().url());
            if (url.origin !== new URL(base).origin) return route.abort();
            if (url.pathname === '/api/auth/me') {
                if (reduced) return route.fulfill({ status: 401, json: { error: 'Signed out' } });
                await sessionReady;
                return route.fulfill({ json: { user: { id: 123, role: 'user', name: 'Fixture' } } });
            }
            if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
            return route.continue();
        });
        const destination = '/privacy?source=sign-in#privacy';
        await page.goto(new URL('/auth/transition?returnTo=' + encodeURIComponent(destination), base).href);
        const status = page.getByRole('status').filter({ hasText: translateUi(locale, 'authHandoffLoading') });
        await status.waitFor({ state: 'attached' });
        const logo = page.locator('img:visible');
        await logo.waitFor();
        await logo.evaluate(img => img.decode());
        assert.equal(await logo.count(), 1);
        assert.equal(await page.getByRole('heading').count(), 0);
        assert.equal(await page.getByRole('list').count(), 0);
        const animated = await logo.evaluate(img => {
            for (let node = img; node && node !== document.body; node = node.parentElement) {
                if (node.getAnimations().some(animation => animation.playState === 'running')) return true;
            }
            return false;
        });
        assert.equal(animated, !reduced, 'logo respects the motion preference');
        const manual = page.getByRole('button', { name: translateUi(locale, 'authHandoffContinueNow') });
        assert.equal(await manual.isVisible(), false);
        if (reduced) {
            await manual.click({ timeout: 15000 });
        } else {
            await page.screenshot({ path: path.join(out, 'phone-loader.png') });
            finishRefresh();
        }
        await page.waitForURL(new URL(destination, base).href);
        if (!reduced) {
            // The form also shows this loader before the transition route. A failed
            // sign-in must dismiss it and return the user to the original form.
            await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { error: 'Signed out' } }));
            let rejectLogin;
            const loginPending = new Promise(resolve => { rejectLogin = resolve; });
            await page.route('**/api/auth/login', async route => {
                await loginPending;
                await route.fulfill({ status: 400, json: { error: 'Fictional login error' } });
            });
            await page.goto(new URL('/partner-login', base).href);
            await page.locator('#auth-login-id').fill('fixture');
            await page.locator('#auth-password').fill(randomUUID());
            await page.locator('#auth-submit').click();
            await status.locator('img').waitFor();
            await status.locator('img').evaluate(img => img.decode());
            rejectLogin();
            await status.waitFor({ state: 'detached' });
            await page.getByText('Fictional login error', { exact: true }).waitFor();
        }
        await page.close();
    }
    console.log('Automatic redirect, manual fallback and form recovery passed. Phone preview in ' + out);
} finally {
    await browser?.close();
    await server.close();
}
