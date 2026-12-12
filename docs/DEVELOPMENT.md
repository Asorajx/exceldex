# Development

How to build and test ExcelDex from source.

## Setup

You'll need Node.js 22.22+ or 24.15+ (see `.nvmrc`) and npm. Open a terminal in the project folder and install the dependencies:

```bash
npm install
```

If PowerShell blocks npm, use `npm.cmd` instead of `npm`.

## Commands

```bash
npm run dev     # start the development server
npm test        # unit, component, accessibility and privacy tests
npm run build   # type-check and production build
npm run preview # serve the production build locally
npm run lint    # lint
npm run eval    # search evaluation report
```

## Feedback service

The feedback page lives in [feedback-service](../feedback-service). It has its own packages, tests and publishing steps, described in its [README](../feedback-service/README.md).
