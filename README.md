# Page Chat Analyst (Edge Extension)

Eine Edge/Chrome MV3 Extension, die die **aktuelle Webseite analysiert**, dynamische "mehr laden"-Aktionen ausführt, Inhalt als Text extrahiert und diesen als Kontext an ein LLM übergibt.

## Features

- Side Panel UI (rechts andockbar und durch Browsergröße anpassbar)
- Auto-Expand von typischen "show more / load more" Buttons
- Extraktion von:
  - Seitentitel/URL
  - Headings
  - Buttons / Links (semantic outline)
  - Bereinigtem Seiten-Text
- Chat gegen beliebigen OpenAI-kompatiblen Endpoint (API Key + Endpoint + Model)
- Export des extrahierten Kontexts als TXT
- Nur textbasierte Assets im Repository (keine Binärdateien)

## Installation (Entwicklermodus)

1. `edge://extensions` öffnen.
2. **Entwicklermodus** aktivieren.
3. **Entpackte Erweiterung laden** und dieses Verzeichnis auswählen.
4. Auf das Extension-Icon klicken -> Side Panel öffnet sich.

## Hinweise

- Bibliotheken wie **Crawlee/Playwright** laufen nicht direkt im Browser-Extension-Content-Script. Diese sind eher für Node-Backend-Crawling gedacht.
- Falls du LangChain nutzen willst, empfehle ich einen kleinen Backend-Service (z. B. Worker/API), den die Extension aufruft.
