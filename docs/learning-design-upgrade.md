# Learn, Practice and Design upgrade

Historical record from before the standalone Learn and Practice screens were retired. The project UI/UX design reference remains available under Blueprints.

Extends the existing routes, authentication, Firebase AI Logic and progress services. Existing project discovery, blueprints, languages and publishing workflow remain compatible.

## 1. Files created

- `scripts/learningStudioBrowser.ts`
- `scripts/learningStudioSmoke.ts`
- `scripts/nativeLessonExamples.ts`
- `server/codeExecutionHandler.ts`
- `src/components/designs/DesignLibrary.tsx`
- `src/components/designs/DesignPreview.tsx`
- `src/components/designs/DomainSchematic.tsx`
- `src/components/learning/ContextualTutor.tsx`
- `src/components/learning/CoursePracticeStats.tsx`
- `src/components/learning/LearningContinuation.tsx`
- `src/components/learning/LessonConnections.tsx`
- `src/components/practice/CodeEditor.tsx`
- `src/components/practice/LessonPlayground.tsx`
- `src/components/practice/PracticeCodingWorkspace.tsx`
- `src/data/academy/native/cCourse.ts`
- `src/data/academy/native/cppCourse.ts`
- `src/data/academy/native/lessonFactory.ts`
- `src/data/academy/native/practice.ts`
- `src/data/academy/native/projects.ts`
- `src/data/academy/resources.ts`
- `src/data/designs/catalog.ts`
- `src/data/designs/domains.ts`
- `src/data/designs/learning.ts`
- `src/data/designs/patterns.ts`
- `src/data/designs/types.ts`
- `src/firebase/designService.ts`
- `src/hooks/useDesignWorkspace.ts`
- `src/services/codeExecution.ts`
- `src/styles/learning-studio.css`
- `src/utils/practiceProgress.ts`
- `src/utils/designWorkspace.ts`
- `src/utils/learningHandoff.ts`
- `src/utils/tutorPolicy.ts`
- `docs/learning-design-upgrade.md` (this report)

## 2. Files modified

- `package.json`
- `scripts/browserAudit.ts`
- `scripts/validateAcademy.ts`
- `server/index.ts`
- `src/App.tsx`
- `src/components/Header.tsx`
- `src/components/screens/AcademyScreen.tsx`
- `src/components/screens/DashboardScreen.tsx`
- `src/components/screens/PracticeScreen.tsx`
- `src/components/screens/UIUXPlannerScreen.tsx`
- `src/data/academy/learningCatalog.ts`
- `src/data/academy/practiceCatalog.ts`
- `src/data/academy/types.ts`
- `src/firebase/academyService.ts`
- `src/firebase/aiLogicService.ts`
- `src/navigation/screenRegistry.ts`
- `vite.config.ts`

## 3. C modules

- Introduction to C
- Variables and Data Types
- Safe Input and Output
- Operators, Precedence and Bitwise Reasoning
- Branching with if and switch
- for, while and do-while Loops
- Functions, Scope and Recursion
- Arrays, Traversal, Search and Sorting
- Character Arrays and Safe Strings
- Pointers, Indirection and Function Pointers
- Structures, Unions, typedef and enum
- Dynamic Memory and Lifetime
- File Handling and Error Recovery
- Preprocessor and Header Boundaries
- Command Arguments and Data Structures
- C Projects

## 4. C++ modules

- Introduction to C++
- Variables, Types and Initialization
- Operators and Evaluation
- Conditions and Branch Coverage
- Loops and Range Traversal
- Functions, Overloads and Recursion
- Arrays and Fixed-size Storage
- Strings and Text Input
- Pointers and References
- Classes, Objects and Lifetimes
- Encapsulation and Invariants
- Inheritance and Substitutability
- Static and Runtime Polymorphism
- Abstraction and Interface Design
- Function and Class Templates
- Exceptions and Resource Safety
- STL Containers, Pairs and Iterators
- Standard Algorithms and Search Bounds
- File Streams and Persistence
- Smart Pointers and Ownership
- Modern C++ Value Semantics
- Data Structures, Complexity and Graphs
- Competitive Programming and Reliable IO
- C++ Projects

## 5. C lessons

23 lessons: 15 core module lessons plus 8 runnable project cores, grouped into 16 modules. Includes explanations, syntax, working code/output, line annotations, mistakes, notes, exercises, quizzes, interview questions and real uses. Existing previous/next, completion and quiz controls remain; Try It Yourself and topic practice connect learning to coding.

## 6. C++ lessons

31 lessons: 23 core module lessons plus 8 runnable project cores, grouped into 24 modules. Covers OOP, templates, STL, algorithms, exceptions, files, ownership, modern C++, data structures and competitive programming. There are now 34 courses and 677 lessons across the full catalog.

## 7. Practice problems

2,382 total: existing 2,350 preserved plus 32 original native stdin/stdout problems across Easy, Medium and Hard. C/C++ support is per problem; STL/OOP-specific problems are C++ only. Each new problem has at least two visible cases and honestly declares zero connected hidden tests. Existing languages remain alongside C/C++.

## 8. UI/UX entries

520 original schematic concepts combine 26 domain workflows with 20 distinct layout/interaction structures. Each has metadata, license/source, SVG preview, hierarchy, components, typography/palette/spacing/motion guidance, responsive behavior and specific prompts. These are inspectable concepts, not imported premium templates or 520 finished applications.

## 9. 2D designs

208: editorial, bento, master-detail, timeline, kanban, comparison, wizard and command structures across all domains.

## 10. 3D designs

156: canvas, product stage, perspective, layered, floating and isometric structures. Lightweight SVG/CSS illustrate depth; optional Three.js recommendations do not introduce a runtime dependency.

## 11. Futuristic designs

156: hologram, HUD, neural, cockpit, glass command and mission structures. Essential controls and text stay outside decorative transforms.

## 12. Categories

- AI assistant workspace
- Developer dashboard
- Learning platform
- Product storefront
- Personal finance workspace
- Care appointment portal
- Developer portfolio
- Subscription pricing
- Secure login and account entry
- Product analytics
- Project planning board
- Customer relationship workspace
- Team conversation
- Community feed
- Game session hub
- Music listening workspace
- Video learning platform
- Travel itinerary planner
- Food ordering workspace
- Account operations portal
- Connected device console
- Research evidence library
- Administration console
- Product landing story
- AI coding environment
- Spatial control concept

Searchable tags: 2D, 3D, 3D UI, 3D UI Designs, AI Assistant, AI IDE, AI SaaS, AR/VR Concept, Admin Panel, Analytics, Authentication, Banking, Bento UI, CRM, Chat UI, Cyberpunk, Dark UI, Desktop App, Developer Tools, E-commerce, EdTech UI, FinTech UI, Flat Design, Food Delivery, Futuristic, Futuristic UI, Gaming UI, Glassmorphism, Gradient UI, HealthTech UI, IoT Dashboard, Landing Page, Light UI, Luxury UI, Material Design, Minimal, Mobile App, Modern UI, Music App, Portfolio, Pricing Page, Project Management, Social Media, Travel App, Video Platform, Web App.

25 UI/UX lessons and 35 challenges include explanations, examples, exercises and acceptance criteria. Completions are learner-reported, not automated design-quality assessments.

## 13. Educational sources

Linked references: GNU C Introduction and Reference Manual, GCC docs, cppreference C/C++, C++ Core Guidelines and W3C WCAG 2.2. Resource records include title, author, URL, license/URL, language, topic, description and usage. Sources & Attribution is available in courses/library. Educational examples are independently authored. No books, PDFs, premium assets or third-party articles are imported.

## 14. Licenses

New educational text, examples and original concepts: CC BY 4.0 with DevMentor attribution. References retain their terms: GNU/GCC manuals GFDL; cppreference CC BY-SA/GFDL; C++ Core Guidelines MIT code/CC BY 4.0 text; W3C document license. External-link metadata does not relicense or redistribute those works. Existing application licensing is unchanged.

## 15. C execution architecture

Shared editor supports stdin, syntax colors, line numbers, auto-indent, bracket pairing/match status, reset, copy, fullscreen, save/autosave, Run and Submit. Firebase-token requests use relative /api/code-execution. Vite and existing Express share an authenticated rate-limited provider adapter. The app host never compiles or executes arbitrary learner code.

Native execution is disabled until a separately isolated trusted HTTPS provider is configured server-side through CODE_EXECUTION_PROVIDER_URL, CODE_EXECUTION_PROVIDER_TOKEN and CODE_EXECUTION_ISOLATION_CONFIRMED=true. No values are committed/requested. These are future runner settings, not Firebase deployment credentials. C uses GCC C17. Provider contract: 2s CPU, 3s wall, 128MB, 16 processes, 64KB output, disabled network, ephemeral filesystem and cleanup. The provider must actually enforce these limits; a JSON contract alone does not establish isolation.

## 16. C++ execution architecture

Same boundary with G++ C++17. Submit accepts only known native IDs and requires the provider's authoritative suite. Client/server reject malformed and inconsistent Accepted verdicts. Run never claims hidden-test acceptance. Missing provider, SPA fallback, timeout, invalid responses and compiler/runtime errors have explicit states. No native runner is connected to Firebase Hosting by this change; real native execution/judging remains unavailable until separate infrastructure exists. Existing JavaScript visible-sample execution stays in its browser worker.

## 17. Practice AI

Inline tutor has 15 actions including Ask Anything, plus typed questions. Explicit requests include language, problem/topic/difficulty, starter/current code, diagnostics, known failing visible samples, stdin and history. Hint/topic/full-solution/debug policies are distinct; negative requests such as “don't give the full solution” remain hints. Sessions are account/item/tab scoped. Failures retain questions and support retry without fabricated fallback answers.

## 18. Topic AI

Every lesson has contextual Ask AI, editable playground handoff and related practice. Learn This Topic requests basics, syntax, examples, walkthrough, mistakes, quiz and practice inline. Reuses existing Firebase AI Logic/model access and quota. Prompt policies guide models, but cannot guarantee every generated answer or prevent every disclosure.

## 19. Design AI

Inline assistant receives the selected workflow, structure, components and constraints. Context-specific implementation prompts target Codex, Gemini, Google AI Studio, Cursor or Claude. DevMentor remains the host, not an external coding-tool recommendation. No unsolicited model request or fake answer occurs.

## 20. Database

Adds bounded designWorkspace to existing users/{uid}, transactionally merged without overwriting profile fields. Existing owner-only rules apply; no new collection/index/rule deployment/destructive migration. Saves/favorites/collections, design completion/activity and continuation pointers persist only after successful writes. Existing courseProgress/practiceProgress/practiceSubmissions contracts remain. Per-language solved counts deduplicate authoritative Accepted submissions, so solving a shared problem in both C and C++ preserves both counts. Draft/stdin/history keys are account/item scoped. Failed saves retain previous state.

## 21. Performance

12 previews per page, lightweight SVG, lazy/dynamic catalog search, debounced drafts, bounded history/context/output and cloud writes only on user actions. No new runtime dependencies. Responsive grids collapse and reduced-motion rules disable decorative transitions.

## 22. Security and accessibility

Existing Auth/App Check preserved. Native adapter verifies identity, applies IP and per-user limits, validates payload/language/problem/verdict, bounds output, restricts provider to server-configured HTTPS and rejects redirects. No learner code executes on the web host; secrets remain server-side. Escaped source rendering, owner-scoped cloud writes, labeled controls, visible focus, semantic search dialog with focus trap. Ctrl/Cmd+M or Escape releases editor Tab indentation. Production OAuth/Firestore/model and native isolation require separate authenticated integration testing.

## 23. Verification

Passed locally: npm install, TypeScript lint, all repository unit/regression suites, client and server production builds, all 54 trusted GCC/G++ lesson examples, and the full Chromium audit (36 screens, three project-data modes, eight widths; no unexpected browser errors). Additional focused checks verify recovery and editor visibility in both themes. Commands: npm install; npm run lint; npm run test; npm run build (client+server); npm run test:native-examples; npm run test:browser. All 54 trusted authored lesson programs compile with GCC/G++ warnings-as-errors and their observed output matches the displayed output; this is content verification, never arbitrary learner execution.

Browser coverage: modules/completion/refresh, playground handoff/stdin/draft restoration, hint/topic/solution/debug AI and unavailable AI, unavailable runner/compiler/runtime/timeout/invalid verdicts, JavaScript samples, design search/filters/detail/prompt, save/favorite/collections/reload/failure, design progress, dashboard/search, themes and widths 1920/1440/1280/1024/768/430/390/360. Browser Auth, Firestore, AI and native-runner responses use controlled test doubles; these do not prove live cloud/provider behavior.

## 24. Remaining limitations

- Native runner/authoritative judge infrastructure is not connected; the UI states this honestly.
- Real Google OAuth, production Firestore transactions and live AI require a signed-in session. No live authenticated or Firestore emulator verification is claimed.
- Course modules are overview lessons plus runnable project cores and extension exercises, not complete commercial banking/commerce systems.
- Designs are original schematics, not premium files or finished 3D apps. Skill levels reflect learner-reported activity, not certified competence.
- Existing unavailable language runners and parameterized practice variants are preserved.
- Generative responses require learner judgment; policy prompts cannot guarantee all model behavior.

Publishing follows AGENTS.md: verified commit to main → existing GitHub Actions → permanent Firebase URL. Deployment is claimed only after observed workflow success and live verification.
