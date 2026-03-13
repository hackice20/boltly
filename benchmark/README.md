## LLM Code Benchmark

Single–page Next.js app for benchmarking how different LLMs rate a pasted code snippet (TS, TSX, HTML, or CSS) on a 0–10 quality scale.

![Benchmark UI](./public/Screenshot%20From%202026-03-13%2020-24-20.png)

![Model scores](./public/Screenshot%20From%202026-03-13%2020-24-34.png)

### Features

- Paste a TS / TSX / HTML / CSS snippet and select its language.
- Sends the same prompt and code to multiple models:
  - Groq: `openai/gpt-oss-120b`, `meta-llama/llama-4-scout-17b-16e-instruct`, `moonshotai/kimi-k2-instruct-0905`
  - Anthropic Claude
  - Gemini: `gemini-3-flash-preview`
- Each model returns:
  - A **numeric score** between 0 and 10.
  - A **one-sentence justification** focused on code quality.
- Clean, single-page layout with results displayed in cards under the form.

