# DevBlueprint Learn Reference Library

These files are local research/reference sources for the Learn section. They are **not** imported into the Vite bundle and should not be shipped as application assets. Lesson text in the app is rewritten/original educational material structured from these sources plus current official documentation.

## Downloaded PDFs

- `HTML5NotesForProfessionals.pdf` — HTML foundations and accessibility-oriented markup topics. GoalKicker / Stack Overflow Documentation text, CC BY-SA.
- `CSSNotesForProfessionals.pdf` — CSS selectors, box model, responsive design, Flexbox, Grid, transforms, performance. GoalKicker / Stack Overflow Documentation text, CC BY-SA.
- `JavaScriptNotesForProfessionals.pdf` — JavaScript language, DOM/browser patterns, asynchronous code and core APIs. GoalKicker / Stack Overflow Documentation text, CC BY-SA.
- `ReactJSNotesForProfessionals.pdf` — React components, props, state, forms, routing and performance. Older material; current React docs are used to correct/version-update it.
- `TypeScriptNotesForProfessionals.pdf` — TypeScript core types, interfaces, generics, narrowing/testing. Older material; current TypeScript Handbook is the version-sensitive source.
- `NodeJSNotesForProfessionals.pdf` — Node.js runtime, HTTP, files, async patterns, Express-related material. Older material; current Node.js Learn/Express docs are also used.
- `SQLNotesForProfessionals.pdf` — SQL queries, joins, grouping, DDL/DML, keys and indexes.
- `GitNotesForProfessionals.pdf` — Git basics, history, branches, remotes, merging, rebasing, recovery and internals.
- `OpenDataStructures.pdf` — Pat Morin, *Open Data Structures: An Introduction*; sequences, lists, queues, hash tables, trees, heaps, sorting and graphs. AU Press open-access edition.
- `Algorithms-JeffErickson.pdf` — Jeff Erickson, *Algorithms*; recursion, backtracking, dynamic programming, greedy algorithms, graph algorithms, shortest paths, flows and NP-hardness. CC BY 4.0.
- `DiveIntoDeepLearning.pdf` — Zhang, Lipton, Li, Smola, *Dive into Deep Learning*; ML foundations, neural networks, optimization, CNNs, sequence models, attention/transformers and applications.
- `OWASP-WSTG-v4.2.pdf` — OWASP Web Security Testing Guide v4.2; security testing framework and web application security test domains. CC BY-SA 4.0.
- `PostgreSQL-18-Manual.pdf` — PostgreSQL 18 official manual; SQL language, database design, indexes, concurrency, administration and performance.
- Pro Git (official online book) — additional Git/GitHub reference at https://git-scm.com/book/en/v2. The separate PDF attempt was removed because that mirror download was incomplete.

## Current official web references used with the PDFs

Framework-specific lessons use current official documentation where a PDF is old or where no strong current book PDF exists:

- MDN Web Docs — HTML, CSS, JavaScript, accessibility and browser APIs.
- React Learn — components, state, effects and modern React patterns.
- TypeScript Handbook — current type system, narrowing, generics, modules and tsconfig.
- Node.js Learn — HTTP, filesystem, async/event loop, testing and security.
- Express Guide — routing, middleware and error handling.
- Next.js Documentation — App Router, server/client components, data fetching and deployment.
- Firebase Documentation — Authentication, Firestore, Security Rules, Functions, Hosting and Emulator Suite.
- Gemini API Documentation — model calls, structured output, function calling, multimodal input, safety and production integration.
- GitHub Documentation — pull requests, Actions, issues, code scanning and repository security.
- Google SRE books/site — reliability, SLOs, monitoring, release engineering, incident response and production readiness.
- Tech Interview Handbook — coding/behavioral interview preparation and study structure.

## Course-to-source map

| Learn course | Primary sources |
| --- | --- |
| HTML Foundations | HTML5 Notes + MDN |
| CSS Layout & Responsive Design | CSS Notes + MDN |
| Modern JavaScript | JavaScript Notes + MDN |
| Git & GitHub Workflow | Git Notes + Pro Git + GitHub Docs |
| React Application Development | React Notes + current React Learn |
| TypeScript Essentials | TypeScript Notes + current TypeScript Handbook |
| Node.js & Express APIs | Node.js Notes + Node Learn + Express Guide |
| SQL & Database Fundamentals | SQL Notes + PostgreSQL 18 Manual |
| Firebase Full-Stack Builder | Node/SQL references + current Firebase Docs |
| REST API Design | Node.js Notes + Express Guide + OWASP |
| Data Structures & Algorithms | Open Data Structures + Erickson Algorithms |
| OOP & Computer Science Fundamentals | Think Python + Open Data Structures |
| AI, Generative AI & Gemini | Dive into Deep Learning + Gemini Docs |
| Testing, Deployment & DevOps Basics | OWASP + Git/Pro Git + Google SRE |
| Interview Preparation | Erickson Algorithms + Tech Interview Handbook |
| Python Foundations | User-provided Think Python 3rd Edition + Python docs |
| Next.js Application Development | React reference + current Next.js Docs |
| GitHub Collaboration & Automation | Pro Git/Git Notes + GitHub Docs |
| Express API Development | Node.js Notes + current Express Guide |
| Data Structures | Open Data Structures |
| Algorithms & Problem Solving Patterns | Erickson Algorithms + Open Data Structures |
| Machine Learning Fundamentals | Dive into Deep Learning |
| Generative AI Engineering | Dive into Deep Learning + Gemini Docs |
| Gemini API Development | Dive into Deep Learning + Gemini API Docs |
| Frontend Development Path | HTML + CSS + JavaScript + React + TypeScript references |
| Backend Development Path | Node + SQL/PostgreSQL + OWASP + Express Docs |
| Full Stack Development | Frontend references + Node + SQL/PostgreSQL + Firebase Docs |
| Cybersecurity for Developers | OWASP WSTG + Google secure/reliable systems material |
| Software Testing | OWASP testing framework + Node test docs + Firebase Emulator docs |
| Deployment & Production Readiness | Git/Pro Git + OWASP + PostgreSQL + Google SRE |
| DevOps Basics | Git/Pro Git + Google SRE + OWASP |
| Computer Science Fundamentals | Open Data Structures + Erickson Algorithms + Think Python |

## Copyright / licensing rule

Do not copy full book passages into application lessons. Keep explanations original and concise, use short code examples written for DevBlueprint, and link back to the source. Local PDFs are for reference and should remain outside `src/`, `public/`, and `dist/`.
