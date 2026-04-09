\# 🌐 Deepseek Web Translator (Edge/Chrome Extension)



A high-performance, minimalist browser extension that translates web pages using your personal Deepseek API. Designed with a sleek Apple-inspired UI and an advanced concurrent translation engine.



\## ✨ Key Features



\* 🚀 \*\*Concurrent Translation Engine\*\*: Bypasses LLM generation speed limits by dynamically chunking text and dispatching concurrent worker threads. Translates long web pages in seconds.

\* 🧩 \*\*DOM-Safe Text Replacement\*\*: Utilizes the native `TreeWalker` API to extract and translate only the deepest pure text nodes. Perfectly preserves all complex HTML structures, hyperlinks, and CSS styling.

\* ⏸️ \*\*State Machine \& Breakpoints\*\*: Features a robust pause/resume functionality. Users can halt the translation mid-way to save API tokens, and resume seamlessly from the exact breakpoint.

\* 💾 \*\*Zero-Latency Caching\*\*: Caches translated results locally. Re-translating or toggling back to the original language happens in 0 milliseconds without consuming additional tokens.

\* 🎨 \*\*Apple-Inspired UI/UX\*\*: 

&#x20;   \* Draggable Floating Action Button (FAB) with magnetic edge-snapping.

&#x20;   \* Real-time size adjustment with CSS variables.

&#x20;   \* Glassmorphism (frosted glass) settings panel with custom dropdowns.



\## 🛠️ Installation (Developer Mode)



Since this extension requires your personal API key, it is currently designed for sideloading:



1\. Clone or download this repository to your local machine.

2\. Open your browser's extension management page:

&#x20;  \* \*\*Edge\*\*: `edge://extensions/`

&#x20;  \* \*\*Chrome\*\*: `chrome://extensions/`

3\. Enable \*\*Developer Mode\*\* (usually a toggle in the bottom left or top right corner).

4\. Click \*\*Load unpacked\*\* and select the folder containing this extension.



\## ⚙️ Configuration



1\. Pin the extension to your toolbar and click the icon to open the Settings panel.

2\. Enter your \*\*Deepseek API Key\*\* (starts with `sk-...`). \*Note: Your key is stored strictly in your browser's local storage and is never uploaded anywhere else.\*

3\. Select your preferred Source and Target languages.

4\. Refresh any web page and click the floating `译` (Translate) button to see the magic!



\## 🔒 Privacy



This extension respects your privacy. It does not track user behavior, inject ads, or store your web data. The text of the web pages you actively choose to translate is sent directly to the official Deepseek API via HTTPS.



\---

\*Developed with ❤️ by GI\*

