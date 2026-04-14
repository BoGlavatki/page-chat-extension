let pageContext = null;
let chatHistory = [];

const $ = (id) => document.getElementById(id);
const chatBox = $("chatBox");
const userInput = $("userInput");
const sendBtn = $("sendBtn");

function showStatus(text, kind = "info") {
  const el = $("status");
  el.textContent = text;
  el.className = `status ${kind === "error" ? "error" : ""}`.trim();
  setTimeout(() => el.classList.add("hidden"), 3500);
}

function addMessage(text, role) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  node.textContent = text;
  chatBox.appendChild(node);
  chatBox.scrollTop = chatBox.scrollHeight;
  return node;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("Kein aktiver Tab gefunden.");
  return tab;
}

function buildSystemPrompt(payload) {
  const { title, url, clicked, outline, text } = payload;
  return [
    "Du bist ein Seitenassistent. Antworte nur basierend auf dem Seitenkontext.",
    `Titel: ${title}`,
    `URL: ${url}`,
    `Automatisch geklickte Expand-Aktionen: ${clicked}`,
    `Headings: ${outline.headings.join(" | ")}`,
    `Buttons: ${outline.buttons.join(" | ")}`,
    `Links: ${outline.links.join(" | ")}`,
    "Seiteninhalt:",
    text
  ].join("\n");
}

async function analyzePage() {
  const tab = await getActiveTab();
  const response = await chrome.tabs.sendMessage(tab.id, {
    type: "ANALYZE_PAGE",
    maxChars: 60000,
    expandLimit: 35
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Analyse fehlgeschlagen.");
  }

  pageContext = response.payload;
  chatHistory = [{ role: "system", content: buildSystemPrompt(response.payload) }];

  userInput.disabled = false;
  sendBtn.disabled = false;
  $("saveTxtBtn").disabled = false;

  addMessage(
    `✅ Seite analysiert: ${pageContext.title}\nExpand-Klicks: ${pageContext.clicked}\nDu kannst jetzt Fragen stellen.`,
    "system"
  );
}

async function loadSettings() {
  const defaults = {
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
    apiKey: ""
  };
  const data = await chrome.storage.local.get(defaults);
  $("endpoint").value = data.endpoint;
  $("model").value = data.model;
  $("apiKey").value = data.apiKey;
}

async function saveSettings() {
  await chrome.storage.local.set({
    endpoint: $("endpoint").value.trim(),
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim()
  });
  showStatus("✅ Einstellungen gespeichert.");
  $("settings").classList.add("hidden");
}

async function callModel(messages) {
  const cfg = await chrome.storage.local.get(["endpoint", "apiKey", "model"]);
  if (!cfg.endpoint || !cfg.apiKey || !cfg.model) {
    throw new Error("Bitte Endpoint, API-Key und Modell konfigurieren.");
  }

  const res = await fetch(cfg.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`
    },
    body: JSON.stringify({ model: cfg.model, messages, temperature: 0.2 })
  });

  if (!res.ok) {
    throw new Error(`LLM Fehler: ${res.status}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Ungültige LLM-Antwort.");
  return content;
}

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text) return;
  userInput.value = "";

  addMessage(text, "user");
  chatHistory.push({ role: "user", content: text });

  sendBtn.disabled = true;
  const typing = addMessage("⏳ Denke nach...", "assistant");

  try {
    const answer = await callModel(chatHistory);
    typing.remove();
    addMessage(answer, "assistant");
    chatHistory.push({ role: "assistant", content: answer });
  } catch (err) {
    typing.remove();
    addMessage(`❌ ${err.message || String(err)}`, "system");
  } finally {
    sendBtn.disabled = false;
  }
}

function saveTxt() {
  if (!pageContext?.text) return;
  const blob = new Blob([pageContext.text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "page-context.txt";
  a.click();
  URL.revokeObjectURL(a.href);
}

function clearChat() {
  pageContext = null;
  chatHistory = [];
  chatBox.innerHTML = '<div class="message system">Lade zuerst die Seite und starte dann den Chat.</div>';
  userInput.disabled = true;
  sendBtn.disabled = true;
  $("saveTxtBtn").disabled = true;
}

$("settingsBtn").addEventListener("click", () => $("settings").classList.toggle("hidden"));
$("saveSettings").addEventListener("click", saveSettings);
$("analyzeBtn").addEventListener("click", () =>
  analyzePage().catch((e) => showStatus(`❌ ${e.message || e}`, "error"))
);
$("sendBtn").addEventListener("click", sendMessage);
$("userInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
$("saveTxtBtn").addEventListener("click", saveTxt);
$("clearBtn").addEventListener("click", clearChat);

loadSettings();
