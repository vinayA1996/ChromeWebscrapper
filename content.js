// Check if a string is a valid CSS selector (not HTML)
function isValidCSSSelector(selector) {
    if (!selector || typeof selector !== 'string') return false;
    if (/<[^>]+>/.test(selector)) return false;
    try {
        document.querySelector(selector);
        return true;
    } catch (e) {
        return false;
    }
}

function isExtensionContextValid() {
    try {
        return chrome.runtime && chrome.runtime.id;
    } catch (e) {
        return false;
    }
}

// Simple hash of a string
function hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (Math.imul(31, hash) + str.charCodeAt(i)) | 0;
    }
    return hash;
}

let lastDataHash = null; // Track last scraped data hash

async function scrape() {
    if (!isExtensionContextValid()) {
        console.warn("Extension context invalidated. Please reload the page.");
        return;
    }

    try {
        const { selectors } = await chrome.storage.sync.get({ selectors: [] });

        if (!selectors || selectors.length === 0) {
            console.log("No CSS selectors configured.");
            return;
        }

        const scrapedData = {
            url: window.location.href,
            scrapedAt: new Date().toISOString(),
            data: {}
        };

        selectors.forEach(({ name, selector }) => {
            try {
                if (!name || !selector) return;

                if (!isValidCSSSelector(selector)) {
                    console.error(`Invalid CSS selector for "${name}": "${selector}".`);
                    scrapedData.data[name] = null;
                    return;
                }

                const elements = document.querySelectorAll(selector);
                const values = [];

                elements.forEach((element) => {
                    const text = element.innerText?.trim() || element.textContent?.trim() || '';
                    if (text) values.push(text);
                });

                scrapedData.data[name] = values.length === 0 ? null
                    : values.length === 1 ? values[0]
                    : values;

            } catch (error) {
                if (error instanceof DOMException) {
                    console.error(`Invalid CSS selector for "${name}": "${selector}". Error: ${error.message}`);
                } else {
                    console.error(`Error scraping selector "${name}":`, error);
                }
                scrapedData.data[name] = null;
            }
        });

        const hasData = Object.values(scrapedData.data).some(v => v !== null);
        if (!hasData) {
            console.log("No data found for configured selectors.");
            return;
        }

        // ── Change detection ──────────────────────────────────────────
        // Exclude scrapedAt from the hash so timestamps don't trigger false positives
        const hashInput = JSON.stringify({ url: scrapedData.url, data: scrapedData.data });
        const currentHash = hashString(hashInput);

        if (currentHash === lastDataHash) {
            // Page content hasn't changed — skip sending
            return;
        }

        lastDataHash = currentHash;
        // ─────────────────────────────────────────────────────────────

        if (!isExtensionContextValid()) return;

        try {
            chrome.runtime.sendMessage({ type: "SEND_TO_WEBHOOK", payload: scrapedData }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error("Error sending message:", chrome.runtime.lastError.message);
                } else {
                    console.log("Webhook sent — data changed.");
                }
            });
        } catch (error) {
            if (error.message?.includes("Extension context invalidated")) {
                console.warn("Extension context invalidated. Please reload the page.");
            } else {
                console.error("Error sending message to extension:", error);
            }
        }

    } catch (error) {
        if (error.message?.includes("Extension context invalidated")) {
            console.warn("Extension context invalidated. Please reload the page.");
        } else {
            console.error("Error in scrape function:", error);
        }
    }
}

let scrapeInterval = setInterval(scrape, 5000);

setInterval(() => {
    if (!isExtensionContextValid()) {
        console.warn("Extension context lost. Clearing scrape interval.");
        clearInterval(scrapeInterval);
    }
}, 10000);