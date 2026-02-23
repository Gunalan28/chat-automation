const { chromium } = require('playwright');

class BrowserEngine {
    constructor(onUpdate) {
        this.browser = null;
        this.context = null;
        this.page = null;
        this.onUpdate = onUpdate || (() => { });
    }

    async log(message, isUserVisible = false) {
        console.log(`[BrowserEngine] ${message}`);
        if (isUserVisible) {
            this.onUpdate({ type: 'status', message });
        }
    }

    async init() {
        if (this.browser) return;

        this.log('Launching guest browser...');
        this.browser = await chromium.launch({
            headless: true,
            args: [
                '--disable-blink-features=AutomationControlled',
                '--no-sandbox',
                '--disable-setuid-sandbox'
            ]
        });

        this.context = await this.browser.newContext({
            viewport: { width: 1280, height: 720 },
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        });

        this.page = await this.context.newPage();

        this.log('Connecting to ChatGPT...');
        try {
            await this.page.goto('https://chatgpt.com', { waitUntil: 'load', timeout: 30000 });

            // Accept cookies automatically
            const acceptBtn = await this.page.$('button:has-text("Accept all")');
            if (acceptBtn) await acceptBtn.click();

        } catch (e) {
            this.log(`Initial load error (ignoring): ${e.message}`);
        }
    }

    async askChatGPT(prompt) {
        await this.init();

        try {
            await this.page.waitForSelector('#prompt-textarea', { timeout: 15000 });

            // Bypass any guest mode highlights or overlays
            await this.page.evaluate(() => {
                const buttons = Array.from(document.querySelectorAll('button'));
                const skipBtn = buttons.find(b => b.innerText.includes('Stay on') || b.innerText.includes('Okay'));
                if (skipBtn) skipBtn.click();
            }).catch(() => { });

            this.log('Inputting prompt...');
            await this.page.fill('#prompt-textarea', prompt);

            const composerBtnSelector = '#composer-submit-button';
            await this.page.waitForSelector(composerBtnSelector, { state: 'visible' });
            await this.page.click(composerBtnSelector);

            this.log('Generating...', true);

            let isGenerating = false;
            const startTime = Date.now();
            const timeout = 120000;

            while (Date.now() - startTime < timeout) {
                const btnState = await this.page.evaluate((sel) => {
                    const btn = document.querySelector(sel);
                    if (!btn) return 'not_found';
                    return {
                        ariaLabel: btn.getAttribute('aria-label'),
                        disabled: btn.disabled
                    };
                }, composerBtnSelector);

                if (btnState === 'not_found' || !btnState.ariaLabel) {
                    await this.page.waitForTimeout(200);
                    continue;
                }

                if (btnState.ariaLabel === 'Stop streaming') {
                    isGenerating = true;
                } else if (btnState.ariaLabel === 'Send prompt' && !btnState.disabled) {
                    if (isGenerating) break;
                }

                await this.page.waitForTimeout(200);
            }

            this.log('Finalizing...');
            await this.page.waitForTimeout(500);

            const response = await this.page.evaluate(() => {
                const messages = document.querySelectorAll('div[data-message-author-role="assistant"]');
                if (messages.length === 0) return null;
                return messages[messages.length - 1].innerText.trim();
            });

            if (response) {
                this.log('Success.');
                return response;
            } else {
                return "Failed to extract response. ChatGPT may require login for this prompt.";
            }

        } catch (error) {
            this.log(`Error: ${error.message}`);
            return `Automation Error: ${error.message}`;
        }
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
            this.context = null;
            this.page = null;
        }
    }
}

module.exports = BrowserEngine;
