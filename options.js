const DEFAULT_WEBHOOK_URL = "https://webhook.site/b02d2cad-1dc0-4e4e-8cd7-49fdf3bc1afb";

function setStatus(text, kind) {
  const el = document.getElementById("status");
  el.textContent = text || "";
  el.classList.remove("ok", "err");
  if (kind) el.classList.add(kind);
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidCSSSelector(selector) {
  if (!selector || typeof selector !== 'string') return { valid: false, error: 'Empty selector' };
  
  // Check if it contains HTML tags (common mistake)
  if (/<[^>]+>/.test(selector)) {
    return { 
      valid: false, 
      error: 'This looks like HTML, not a CSS selector. Please use a CSS selector like .class-name or #id-name' 
    };
  }
  
  // Try to validate the selector syntax
  try {
    // Create a temporary element to test the selector
    const testEl = document.createElement('div');
    testEl.querySelector(selector);
    return { valid: true };
  } catch (e) {
    return { 
      valid: false, 
      error: 'Invalid CSS selector syntax. Please check your selector.' 
    };
  }
}

async function load() {
  const { webhookUrl, selectors } = await chrome.storage.sync.get({ 
    webhookUrl: DEFAULT_WEBHOOK_URL,
    selectors: []
  });
  document.getElementById("webhookUrl").value = webhookUrl || "";
  loadSelectors(selectors || []);
}

function loadSelectors(selectors) {
  const container = document.getElementById("selectorsContainer");
  container.innerHTML = "";
  
  if (selectors.length === 0) {
    addSelectorRow();
  } else {
    selectors.forEach((selector, index) => {
      addSelectorRow(selector.name, selector.selector, index);
    });
  }
}

function addSelectorRow(name = "", selector = "", index = null) {
  const container = document.getElementById("selectorsContainer");
  const item = document.createElement("div");
  item.className = "selector-item";
  
  const id = index !== null ? index : Date.now();
  
  // Create elements safely
  const header = document.createElement("div");
  header.className = "selector-header";
  
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "selector-name";
  nameInput.placeholder = "Field name (e.g., Product Name)";
  nameInput.value = name;
  nameInput.setAttribute("data-id", id);
  
  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "danger remove-btn";
  removeBtn.setAttribute("data-id", id);
  removeBtn.textContent = "Remove";
  
  header.appendChild(nameInput);
  header.appendChild(removeBtn);
  
  const selectorTextarea = document.createElement("textarea");
  selectorTextarea.className = "selector-css";
  selectorTextarea.placeholder = "CSS Selector (e.g., .product-title, #price, div.item)";
  selectorTextarea.setAttribute("data-id", id);
  selectorTextarea.textContent = selector;
  
  const errorDiv = document.createElement("div");
  errorDiv.className = "selector-error";
  errorDiv.setAttribute("data-id", id);
  errorDiv.style.display = "none";
  errorDiv.style.color = "var(--danger)";
  errorDiv.style.fontSize = "12px";
  errorDiv.style.marginTop = "4px";
  
  item.appendChild(header);
  item.appendChild(selectorTextarea);
  item.appendChild(errorDiv);
  container.appendChild(item);
  
  // Add remove button listener
  removeBtn.addEventListener("click", () => {
    item.remove();
    saveSelectors();
  });
  
  // Add input listeners for auto-save
  nameInput.addEventListener("input", () => {
    saveSelectors();
  });
  
  // Validate selector on input
  selectorTextarea.addEventListener("input", () => {
    const selectorValue = selectorTextarea.value.trim();
    if (selectorValue) {
      const validation = isValidCSSSelector(selectorValue);
      if (!validation.valid) {
        errorDiv.textContent = validation.error;
        errorDiv.style.display = "block";
        selectorTextarea.style.borderColor = "var(--danger)";
      } else {
        errorDiv.style.display = "none";
        selectorTextarea.style.borderColor = "var(--border)";
      }
    } else {
      errorDiv.style.display = "none";
      selectorTextarea.style.borderColor = "var(--border)";
    }
    saveSelectors();
  });
  
  // Validate on load if selector exists
  if (selector) {
    const validation = isValidCSSSelector(selector);
    if (!validation.valid) {
      errorDiv.textContent = validation.error;
      errorDiv.style.display = "block";
      selectorTextarea.style.borderColor = "var(--danger)";
    }
  }
}

async function saveSelectors() {
  const items = document.querySelectorAll(".selector-item");
  const selectors = [];
  let hasErrors = false;
  
  items.forEach((item) => {
    const name = item.querySelector(".selector-name").value.trim();
    const selector = item.querySelector(".selector-css").value.trim();
    
    if (name && selector) {
      const validation = isValidCSSSelector(selector);
      if (validation.valid) {
        selectors.push({ name, selector });
      } else {
        hasErrors = true;
      }
    }
  });
  
  await chrome.storage.sync.set({ selectors });
  return !hasErrors;
}

async function save() {
  const value = document.getElementById("webhookUrl").value.trim();
  if (!isValidHttpUrl(value)) {
    setStatus("Please enter a valid http(s) URL.", "err");
    return;
  }

  const selectorsValid = await saveSelectors();
  if (!selectorsValid) {
    setStatus("Some selectors are invalid. Please fix them before saving.", "err");
    return;
  }

  await chrome.storage.sync.set({ webhookUrl: value });
  setStatus("Saved.", "ok");
  window.setTimeout(() => setStatus(""), 1200);
}

async function resetToDefault() {
  await chrome.storage.sync.set({ webhookUrl: DEFAULT_WEBHOOK_URL });
  document.getElementById("webhookUrl").value = DEFAULT_WEBHOOK_URL;
  await chrome.storage.sync.set({ selectors: [] });
  loadSelectors([]);
  setStatus("Reset to default.", "ok");
  window.setTimeout(() => setStatus(""), 1200);
}

document.addEventListener("DOMContentLoaded", () => {
  load().catch((e) => setStatus(String(e), "err"));

  document.getElementById("saveBtn").addEventListener("click", () => {
    save().catch((e) => setStatus(String(e), "err"));
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    resetToDefault().catch((e) => setStatus(String(e), "err"));
  });

  document.getElementById("addSelectorBtn").addEventListener("click", () => {
    addSelectorRow();
  });
});

