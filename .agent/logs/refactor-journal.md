## 2025-05-18 — Refactored Markdown logic in ArticlePage

- **💡 What:** Extracted Markdown logic parsing out of `src/pages/ArticlePage.tsx` into a new utility file `src/utils/markdownParser.ts`. Fixed a bug where bold and italic tags were consuming format characters greedily causing parsing issues when multiple elements appear on the same line.
- **🎯 Why:** Code smell identified (SRP violation and logic coupling in page component). `ArticlePage.tsx` had custom markdown parsing logic that is better extracted to a pure function for testing and reuse. Additionally, the non-greedy matching fix required by memory could be easily added and verified.
- **📁 Files Changed:**
  - `src/pages/ArticlePage.tsx`: Removed `MarkdownContent` logic inside `escapeHtml` and inline logic; updated to use `parseMarkdown`.
  - `src/utils/markdownParser.ts`: New file containing `escapeHtml` and `parseMarkdown` with the greedy bug fix applied.
  - `src/utils/__tests__/markdownParser.test.ts`: Added unit tests for the newly extracted functions.
- **🧹 Architectural Gain:** SRP applied (logic separated from components into purely functional helpers). Testability greatly improved. Avoids polluting UI components with non-trivial text transformations.
- **🔬 Verification:** Confirmed that `tsc`, `npm test`, `npm run lint`, and `npm run build` pass smoothly.

## 2026-09-07 — Extracted calculateScore to pure function

- **💡 What:** Extracted the `calculateScore` business logic function out of `src/components/game/QuestionEngine.tsx` and moved it to the pure utility file `src/utils/progressLogic.ts`.
- **🎯 Why:** Code smell identified: Business rules embedded directly in UI components violating the Single Responsibility Principle.
- **📁 Files Changed:**
  - `src/components/game/QuestionEngine.tsx`: Removed `calculateScore` definition and imported it.
  - `src/utils/progressLogic.ts`: Added the `calculateScore` function and explicitly typed it with `QuestionDocument`.
- **🧹 Architectural Gain:** SRP applied (business logic decoupled from view layer); improved testability by moving logic to a pure function.
- **🔬 Verification:** Confirmed that `tsc`, `npm test`, `npm run lint`, and `npm run build` passed.

## 2024-05-24 — [Refactor `AuthContext.tsx` Hook Extraction]

- **💡 What:** Extracted inline `useEffect` logic responsible for redirect processing, state subscription, and domain redirects into specialized sub-hooks (`useAuthRedirect.ts`, `useAuthState.ts`, `useDomainRedirect.ts`) inside `src/hooks/auth/`.
- **🎯 Why:** `AuthContext.tsx` violated the Single Responsibility Principle by being a "God component" managing side-effects for redirects, URL enforcing, and database state updates alongside React state providing.
- **📁 Files Changed:**
  - `src/context/AuthContext.tsx`: Reduced in size; delegates logic to sub-hooks.
  - `src/hooks/auth/useAuthRedirect.ts`: Manages Google login redirects on mobile.
  - `src/hooks/auth/useAuthState.ts`: Subscribes to Firebase Auth changes and pulls user data from Firestore.
  - `src/hooks/auth/useDomainRedirect.ts`: Protects against users accessing the `.web.app` raw url instead of the real domain.
  - `src/hooks/auth/index.ts`: Exposes the new hooks.
- **🧹 Architectural Gain:** SRP — `AuthContext` now primarily provides state and acts as a central aggregator, while side effects are localized in specific domain hooks. Better composability.
- **🔬 Verification:** `npx tsc -b --noEmit`, `npm test`, `npm run lint`, and `npm run build` all passed.

## 2023-10-27 — Extracted useNetworkStatus from useOffline

- **💡 What:** Extracted the online/offline event listener and state management logic from `src/hooks/useOffline.ts` into a new, smaller, focused hook `src/hooks/useNetworkStatus.ts`.
- **🎯 Why:** `useOffline` was managing multiple concerns: network status listening, LocalStorage caching, data fetching, and queue-based syncing. By extracting `useNetworkStatus`, `useOffline` is now focused purely on the offline data strategy, while network listening logic is decoupled and reusable.
- **📁 Files Changed:**
  - `src/hooks/useNetworkStatus.ts` (created) - New hook encapsulating network status event listeners.
  - `src/hooks/useOffline.ts` (modified) - Removed `isOnline` from `OfflineState` object and imported `useNetworkStatus` to consume the value.
- **🧹 Architectural Gain:** Single Responsibility Principle (SRP). State logic is split by domain, separating environment polling from offline sync logic.
- **🔬 Verification:** Confirmed that `npx tsc -b --noEmit` and `npm test` successfully passed with 0 errors.
## 2024-10-30 — Refactoring `runPythonCode` in `src/utils/pyodide/runner.ts`

- **💡 What:** Extracted helper functions `evaluateFunctionTests` and `evaluateStdoutTests` from the massively monolithic `runPythonCode` function in `src/utils/pyodide/runner.ts`.
- **🎯 Why:** `runPythonCode` was over 200 lines long, violating the Single Responsibility Principle by orchestrating execution *and* performing complex stdout/function test validations within the same massive try-catch block.
- **📁 Files Changed:**
    - `src/utils/pyodide/runner.ts`: Split testing logic into dedicated private helper functions.
- **🧹 Architectural Gain:** SRP — `runPythonCode` now orchestrates execution and simply delegates validation to focused helper functions, increasing readability and testability.
- **🔬 Verification:** Confirmed that `npx tsc --noEmit` and `npm test` passed successfully.
## 2024-05-30 — Extracted Gamification Checks Logic to Pure Function

- **💡 What:** Extracted `runGamificationChecks` logic from `src/hooks/gamification/useGamificationStore.ts` into a new pure function `runPostLoadGamificationChecks` in `src/utils/gamification/loadLogic.ts`.
- **🎯 Why:** Code smell identified: The hook `useGamificationStore` contained inline business logic for evaluating achievements and missions on state changes, violating SRP. This makes it harder to test independently from React lifecycle.
- **📁 Files Changed:**
  - `src/utils/gamification/loadLogic.ts`: Created `runPostLoadGamificationChecks` pure function.
  - `src/hooks/gamification/useGamificationStore.ts`: Replaced inline logic with the pure function call and handled side-effects cleanly.
- **🧹 Architectural Gain:** SRP — `useGamificationStore` now focuses solely on state management and side effects, while domain rules for post-load logic reside in purely testable utility functions.
- **🔬 Verification:** Confirmed that `tsc -b --noEmit`, `npm test`, `npm run lint`, and `npm run build` all pass successfully.

## 2025-02-14 — Centralize Endgame Mission Lookup

- **💡 What:** Extracted duplicated logic for finding and mapping endgame missions by ID into a pure `getEndgameMissionDef` function. Replaced inline string-splitting parsing inside `missionLogic.ts`, `questionLogic.ts` and `MissionList.tsx`.
- **🎯 Why:** Code smell identified (DRY Violation, brittle string splitting). The logic for resolving endgame missions (e.g. `endgame_speedrun_0` to the base `Mission` definition) was duplicated across three different files, with inconsistent fallback mechanisms.
- **📁 Files Changed:**
  - `src/utils/gamification/missionLogic.ts`: Created `getEndgameMissionDef` and refactored multiple spots to use it.
  - `src/utils/gamification/questionLogic.ts`: Replaced find logic with `getEndgameMissionDef`.
  - `src/components/gamification/MissionList/MissionList.tsx`: Simplified UI mapping.
- **🧹 Architectural Gain:** DRY principle — centralized the ID parsing rules into a single source of truth that safely merges dynamic user mission IDs with static generic definitions.
- **🔬 Verification:** Confirmed that `npx tsc -b --noEmit`, `npm test`, `npm run lint`, and `CI=true npm run build` all pass successfully.
