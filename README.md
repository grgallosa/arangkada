# Arangkada

Arangkada is a mobile-friendly practice app for the Philippine LTO written exam. Choose your license type, code, language, and coverage, then take a practice exam that works offline once installed.

Arangkada is a free, offline-ready LTO driver's license exam reviewer for the Philippines. Practice in English or Tagalog for Non-Professional and Professional licenses, by code and part.

## Disclaimer

Unofficial study aid. Not affiliated with or endorsed by the Land Transportation Office.

## Features

- License type: Non-Professional, with Professional coming soon.
- Exam code and part coverage, including all parts.
- English or Tagalog question language.
- Optional shuffle questions.
- Offline/PWA support with an app shell and online question data.

## How to install and run

Use Node **20.19+ within Node 20, or 22.12+**; Node 22 LTS is recommended.

```sh
npm ci
npm run dev           # development server
npm test              # tests
npm run lint          # lint
npm run build         # validate, then build dist/ and its service worker
npm run preview      # production preview
```

Serve the app over HTTP/HTTPS; opening index.html directly cannot load its JSON.

## Project structure

```text
assets-source/         original artwork, excluded from deployment
schemas/               authoring JSON Schema
scripts/               validation, image optimization, content revision tools
public/data/           question data, optimized artwork, generated metadata
public/icons/          PWA icons
src/components/        shared question, image, and icon UI
src/screens/           Setup, QuizRunner, Results
src/hooks/             exam lifecycle and persistence
src/lib/               data loading, validation, session building, scoring, storage
src/settings.js        passing percentage, license types, relative data path
src/styles.css         layout, color tokens, responsive and accessibility styles
src/service-worker.template.js  generated as dist/sw.js during build
```

## Data format notes

Question sets live in `public/data/sets/` and are referenced from
`public/data/manifest.json`. Each question uses a stable ID of the form
`<SET>-<part>-<number>`. It includes part, number, question text, A/B/C choices,
answer letter, image metadata, and optional duplicate/category fields.

## Known gaps

Some question sets still lack pictures. Affected areas include Tagalog questions
and selected English question sets, where descriptions exist but image files are
not yet available.

## License

The code is released under the MIT License. Copyright holder: **grgallosa**.

Question content may come from third-party or official sources and is not
covered by the code license unless stated.
