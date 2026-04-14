const WAIT_MS = 900;

const EXPAND_SELECTORS = [
  "button[aria-expanded='false']",
  "button[class*='more' i]",
  "button[class*='expand' i]",
  "button[class*='comment' i]",
  "button[class*='reply' i]",
  "button[class*='load' i]",
  "[role='button'][aria-expanded='false']",
  "[data-fetch-mode='older']",
  "a[class*='more' i]"
];

const SKIP_PATTERNS = [
  /login/i,
  /sign\s?in/i,
  /register/i,
  /subscribe/i,
  /cookie/i,
  /accept/i
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isVisible(el) {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function canClick(el) {
  if (!el || el.disabled || !isVisible(el)) return false;
  const text = (el.innerText || el.textContent || "").trim();
  return !SKIP_PATTERNS.some((re) => re.test(text));
}

async function autoExpand(limit = 40) {
  let rounds = 0;
  let totalClicked = 0;

  while (rounds < limit) {
    rounds += 1;
    let clickedThisRound = 0;

    for (const selector of EXPAND_SELECTORS) {
      const candidates = [...document.querySelectorAll(selector)].filter(canClick);
      for (const el of candidates) {
        el.click();
        clickedThisRound += 1;
        totalClicked += 1;
        await sleep(WAIT_MS);
      }
    }

    if (!clickedThisRound) break;
    window.scrollBy({ top: window.innerHeight * 0.8, behavior: "instant" });
    await sleep(500);
  }

  return totalClicked;
}

function semanticOutline() {
  const links = [...document.querySelectorAll("a[href]")]
    .map((a) => (a.innerText || "").trim())
    .filter(Boolean)
    .slice(0, 80);

  const buttons = [...document.querySelectorAll("button, [role='button']")]
    .map((btn) => (btn.innerText || btn.getAttribute("aria-label") || "").trim())
    .filter(Boolean)
    .slice(0, 80);

  const headings = [...document.querySelectorAll("h1,h2,h3")]
    .map((h) => (h.innerText || "").trim())
    .filter(Boolean)
    .slice(0, 40);

  return { headings, buttons, links };
}

function htmlToText(root = document.body) {
  const cloned = root.cloneNode(true);
  cloned.querySelectorAll("script, style, noscript, svg, canvas, iframe").forEach((el) => el.remove());
  return (cloned.innerText || cloned.textContent || "")
    .replace(/\u00A0/g, " ")
    .replace(/\u200B/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/^ +$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

chrome.runtime.onMessage.addListener((message, _, sendResponse) => {
  if (message?.type !== "ANALYZE_PAGE") return;

  (async () => {
    const clicked = await autoExpand(message.expandLimit || 40);
    const outline = semanticOutline();
    const text = htmlToText();

    sendResponse({
      ok: true,
      payload: {
        title: document.title,
        url: window.location.href,
        clicked,
        outline,
        text: text.slice(0, message.maxChars || 50000)
      }
    });
  })().catch((err) => {
    sendResponse({ ok: false, error: err.message || String(err) });
  });

  return true;
});
