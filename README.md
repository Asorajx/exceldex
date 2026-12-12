<img src="assets/icons/exceldex-favicon.svg" alt="" width="64">

# ExcelDex

[![CI/CD](https://github.com/Asorajx/exceldex/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Asorajx/exceldex/actions/workflows/ci-cd.yml)

ExcelDex is a search-first quick reference for Excel functions and tips. It runs in the browser with no backend.

Search for a function by name or by what you're trying to do, and get a plain-English explanation, sample data and a formula you can edit and copy into Excel.

![The ExcelDex home page](docs/images/exceldex.png)

## Features

- Search by name, task, typo, word form, or text inside steps and notes
- A formula builder with required and optional arguments, plus add, remove, reset and copy
- An explanation that rewrites itself as you change the formula
- Sample data and the result for every example
- Keyboard shortcuts and how-tos for Windows and Mac
- No accounts, analytics or third-party requests

## Live demo

Use ExcelDex in your browser at [asorajx.github.io/exceldex](https://asorajx.github.io/exceldex/). There's nothing to install.

## Running from source

You'll need Node.js 22.22+ or 24.15+ and npm. Open a terminal in the project folder, then install the dependencies and start the development server:

```bash
npm install
npm run dev
```

ExcelDex is built with React, TypeScript and Vite.

## Documentation

- [Development](docs/DEVELOPMENT.md)
- [Project report](docs/P05-ExcelDex.md)

## Feedback

Select **Feedback** in ExcelDex to send a comment or suggest a tip. No account is needed. It opens a separate page run on Cloudflare.

You can also report a bug or suggest a feature publicly on [GitHub Issues](https://github.com/Asorajx/exceldex/issues).

## Not affiliated with Microsoft

ExcelDex is an independent project. It isn't affiliated with, endorsed by or sponsored by Microsoft. Microsoft and Excel are trademarks of the Microsoft group of companies. Each entry links to the Microsoft page it was checked against.
