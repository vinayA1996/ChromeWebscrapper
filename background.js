chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type !== "SEND_TO_WEBHOOK") return;

    (async () => {
        try {
            const { webhookUrl } = await chrome.storage.sync.get({
                webhookUrl: "https://webhook.site/b02d2cad-1dc0-4e4e-8cd7-49fdf3bc1afb",
            });

            if (!webhookUrl || typeof webhookUrl !== "string") {
                sendResponse({ ok: false, error: "Webhook URL not configured" });
                return;
            }

            // Make the request from background script (service worker) to avoid CORS
            // Background scripts can make cross-origin requests without CORS restrictions
            const res = await fetch(webhookUrl, {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(message.payload),
            });

            // Check if response is ok
            if (!res.ok) {
                const errorText = await res.text().catch(() => res.statusText);
                sendResponse({ 
                    ok: false, 
                    error: `HTTP ${res.status}: ${errorText}`,
                    status: res.status 
                });
                return;
            }

            sendResponse({ ok: true, status: res.status });
        } catch (err) {
            // Handle network errors, CORS errors, etc.
            const errorMessage = err.message || String(err);
            console.error("Webhook error:", errorMessage);
            
            // Check if it's a CORS error (shouldn't happen from background script, but just in case)
            if (errorMessage.includes("CORS") || errorMessage.includes("Access-Control")) {
                sendResponse({ 
                    ok: false, 
                    error: "CORS error. Make sure the webhook URL allows requests from browser extensions. The request is being made from the extension's background script which should bypass CORS, but the server may be blocking it."
                });
            } else {
                sendResponse({ ok: false, error: errorMessage });
            }
        }
    })();

    // Keep the service worker alive until sendResponse is called.
    return true;
});
