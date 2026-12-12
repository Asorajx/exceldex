# Project 05 - ExcelDex

Duration: 13 - 14 November 2026

Source code: [github.com/Asorajx/exceldex](https://github.com/Asorajx/exceldex)

## 1. Overview

ExcelDex is a search-first quick reference for Excel functions and tips. It runs in the browser with no backend. Feedback is collected by a [separate service](../feedback-service), which the website only links to.

Users search by function name or by describing what they want to do, and get a plain-English explanation, sample data and a formula they can edit and copy into Excel.

### 1.1 Problem

Looking up an Excel function by name works when the name is already known. When only the task is known, such as looking up a value or combining text, the first step is working out which function to look for.

### 1.2 Solution

ExcelDex answers "how do I do this in Excel?" with one search. Results appear as the user types, and each answer explains the function in plain language with a worked sample and an editable formula.

### 1.3 Goals

- Answer a task question with one search
- Explain functions in plain language, with sample data that makes ranges like A2:A5 meaningful
- Be clear about sources, and flag shortcuts that are not in Microsoft's documentation
- Measure search quality instead of assuming it works
- Stay small, static, accessible and well tested

### 1.4 Key Features

| Feature | Description |
|---|---|
| Search | Find an Excel function or tip by its name, by describing the task, or even with a typo. |
| Formula Builder | Edit a formula's arguments and copy it into Excel. |
| Live Explanation | A plain-English explanation that rewrites itself as the formula changes. |
| Worked Examples | Every example shows its sample data and the result. |
| Tips | Keyboard shortcuts and how-tos for Windows and Mac. |
| Sources | Each entry links to the Microsoft page it was checked against. |
| Feedback | Send a comment or a new tip from a separate page, with no account. |
| Privacy | No accounts, no analytics and no third-party requests on the website. |

## 2. Scope

The current implementation does not provide:

- A backend, database or user accounts for the website itself
- An AI assistant
- A spreadsheet engine that calculates real workbooks
- A learning course or teaching platform

## 3. Requirements

### 3.1 Functional Requirements

| ID | Requirement |
|---|---|
| FR-01 | Show results as the user types, matching entry names, task phrases, keywords, descriptions and the text inside steps and notes. |
| FR-02 | Match words within one or two edits of an entry's title, keywords or task phrases, so small typos still find it. |
| FR-03 | Match different forms of the same word, such as "reference", "references" and "referenced", by trimming common endings. |
| FR-04 | Filter the home page by Functions, Tips and each topic, with more than one filter selected at a time. |
| FR-05 | Let users edit a formula's arguments, add or remove optional arguments, reset it and copy it, without editing the formula text directly. |
| FR-06 | Rebuild the plain-English explanation from the formula each time its arguments change. |
| FR-07 | Show the sample data and the result for every example. |
| FR-08 | Show Windows and Mac keycaps for each shortcut, marked "hold together" or "press in turn". |
| FR-09 | Link each entry to the Microsoft page it was checked against, with the date it was last checked. |
| FR-10 | Show a visible note on any part of a tip that is not in Microsoft's documentation. |
| FR-11 | Remember the chosen light or dark theme in the browser. |
| FR-12 | Open the feedback page in a new tab from a Feedback button. |
| FR-13 | Let visitors send a comment or a new tip without an account, and save it as an issue in a private repository. |

### 3.2 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Privacy | The website has no accounts, analytics or third-party requests, with self-hosted fonts. A test fails if a third-party request is added. |
| NFR-02 | Accessibility | Text colours meet WCAG 2.2 AA contrast (4.5:1 for normal text), checked by automated tests, and axe-core checks run on the real screens. |
| NFR-03 | Usability | Search and filters can be used with the keyboard, and the layout adapts to smaller screens. |
| NFR-04 | Search Quality | Search is measured against an evaluation set split into tuning and held-out queries, compared with the original simple matcher. |
| NFR-05 | Portability | The website is a static site with no backend, so it can be hosted anywhere. |
| NFR-06 | Maintainability | Type-checking, linting, the build and the tests run on every push. The feedback service has its own checks. |
| NFR-07 | Security | The feedback page checks that a person is sending, limits how often messages are sent, sets security headers and keeps no logs. |

## 4. Setup & Design

### 4.1 Technology Stack

| Technology | Purpose |
|---|---|
| React | Interface |
| TypeScript | Logic and type safety |
| CSS | Styling, design tokens and responsive layout |
| Vite | Development and building |
| JSON | Content (functions and tips) |
| Vitest, Testing Library, axe-core | Automated tests |
| oxlint | Linting |
| Cloudflare Workers | Runs the feedback page |
| Cloudflare Turnstile | Keeps automated messages out |
| GitHub App | Saves messages to a private repository |

### 4.2 System Architecture

ExcelDex separates the content, search, formula handling and interface into different parts of the project.

- The data module holds the entries in excelEntries.json and typed access to them.
- The search module normalises queries, stems words, scores entries and tolerates typos.
- The formula module parses a formula, rebuilds it, and explains it in words.
- The components contain the search box, home page, answer panel and keycaps.
- The eval folder holds the search evaluation queries, metrics and report.
- The feedback-service folder holds the feedback page, with its own packages, tests and publishing.

### 4.3 Design Decisions

- The website is static with no backend, so it keeps working if the feedback service does not.
- The formula builder only lets users edit arguments, so the formula cannot be broken by accident.
- Shortcuts missing from Microsoft's documentation are kept, with a note, rather than left out.
- The content lives in one JSON file, kept apart from the search and interface code.
- Feedback is a separate page, so the website runs no outside code and sends nothing itself.
- Messages go to a private repository through an app that can only add issues there.

### 4.4 Installation & Usage

ExcelDex runs in the browser at [asorajx.github.io/exceldex](https://asorajx.github.io/exceldex/), with nothing to install.

To run it from source, you need Node.js 22.22+ or 24.15+ and npm. Run `npm install`, then `npm run dev`, and open the local address shown in the terminal. See [DEVELOPMENT.md](DEVELOPMENT.md) for all commands.

## 5. Methodology

ExcelDex was built in small steps, developing the content, search and interface together instead of writing many entries before checking search. Each query is cleaned, split into stemmed words and scored against every entry, with adjustments for typos, rare words and how many of the query's words an entry matches.

Search was measured with an evaluation set of test queries, split into tuning and held-out sets, and compared against the original simple matcher. The project also runs type checking, linting and a production build.

## 6. Testing & Findings

ExcelDex includes automated tests covering search, formula parsing, entry data, clipboard and keyboard behaviour, accessibility, colour contrast and privacy. The tests are in [tests](../tests), and the search evaluation is in [eval](../eval). The feedback service has [its own tests](../feedback-service/tests), which use stand-ins for GitHub and Turnstile.

On the held-out queries, typo tolerance, stemming and reading body text gave the biggest gains over the original matcher. The tests catch regressions, but they do not replace testing with real users, screen readers or other browsers.

## 7. Limitations & Risks

- Search has no synonym list. If a word never appears in an entry, the entry cannot be found by it.
- Search cannot say "nothing relevant", so a query such as "pivot table" still returns weak matches.
- Gains on the tuning queries did not fully carry over to the held-out queries.
- All queries were written by the author, so they show how search behaves, not how strangers would use it.
- Mac shortcuts come from Microsoft's list and have not been tested on a Mac.
- Accessibility has not been checked with real screen readers, Safari, Firefox or real phones.
- Cloudflare can see each feedback message as it passes through.
- Spam protection cannot stop every unwanted message, and retrying after a lost connection can save a message twice.

## 8. Challenges

| Challenge | How it was handled |
|---|---|
| Finding answers without knowing the name | Search scores task phrases, keywords, descriptions and body text, with typo tolerance and stemming. |
| Measuring search quality honestly | Queries are split into tuning and held-out sets, and the report shows results with and without word-for-word copies. |
| Explaining formulas that change | The formula is parsed and rebuilt from its arguments, and the explanation is regenerated each time. |
| Staying accessible and private | axe-core and contrast tests run on the real screens, and a test fails on any third-party request. |
| Taking feedback without a backend on the website | A separate service holds the keys, and the website only links to it. |

## 9. Lessons Learned

- Measure quality instead of assuming it. Splitting test queries into tuning and held-out sets showed how well search worked on questions it had not been tuned for.
- Design search around how people describe a task, not only exact names. Most users do not know the name of the function they need.
- Generate explanations from the data they describe. An explanation built from the formula stays correct as the formula changes.
- Put accessibility and privacy into automated tests. Checks that run on every change are easier to keep than a one-off review.

## 10. Future Improvements

- **Search Quality**
  - Collect real queries and add them to the evaluation file.
  - Label weak matches as closest results instead of presenting them as answers.
- **Content**
  - Split the Math topic and add more tips.
  - Add synonyms through shared concept IDs.
- **Language**
  - Support English and Chinese search.
- **Accessibility & Compatibility**
  - Test with real screen readers, Safari, Firefox and real phones.
