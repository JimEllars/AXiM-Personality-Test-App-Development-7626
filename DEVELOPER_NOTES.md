# Developer Notes

- `src/services/telemetry.js`: Updated offline queue storage to slice to maximum 50 events to prevent massive local payloads, and wrapped standard `fetch` execution inside a `try-catch` to avoid Unhandled Promise Rejections completely stopping the application. Both synchronous and asynchronous rejections fall back seamlessly to local storage.
- `src/components/ErrorBoundary.jsx` / `src/components/common/ErrorBoundary.jsx`: Ensured `trackError` is correctly fired in `componentDidCatch` to egress structured exceptions back to central KV storage.
- `personality-edge-worker/src/index.ts`: Configured an explicit 30 day (`2592000` seconds) TTL for both telemetry batches and archetype counts stored in KV to strictly prevent unmanaged database inflation at edge.
- UI Inputs: Added missing accessibility focus rings (`focus-visible:ring-offset-2`) onto both `ScenarioCardInput.jsx` and `ReactionDilemmaInput.jsx` preventing visual layout shifts while ensuring absolute keyboard clarity without compromising color contrast. Verified standard ARIA states on all slider inputs.
- \`personality-edge-worker/src/index.ts\`: Added strict edge caching headers to GET routes, validated string/array/number structure for incoming payloads up to 32KB limit.
- \`src/services/telemetry.js\`: Standardized event reporting schemas to match central AXiM core specifications via \`ASSESSMENT_COMPLETED\` with mapped archetype and standard error tracking telemetry payload structures. Refactored robust flush cycles including navigator.sendBeacon bindings to unload/hidden events.
- \`src/components/personality/inputs/\`: Improved a11y across Likert, Dilemma, and Tradeoff UI input components providing keybindings mappings for options and 0-100 logic integration on sliders alongside micro-motion CSS animations.
- \`src/store/usePersonalityStore.js\`: Fortified hydration logic on client loads ensuring heavily corrupted offline cached sessions are safely dumped and replaced by the correct UI state rendering preventing runtime react crashes.
- Added documentation for offline telemetry queue, Zustand schema versioning rules, and accessibility attributes added.
- Telemetry: increased offline buffer limit to 100 events. Fixed preflight OPTIONS in `personality-edge-worker/src/index.ts` to include `X-Content-Type-Options: nosniff`. Edge worker now gracefully handles missing KV resources with `X-Telemetry-Status: Degraded`.
- Store Hydration: updated `validateAssessmentIntegrity` in `usePersonalityStore.js` to correctly support numbers from 0 to 100 to avoid purging `TradeoffSliderInput` values mid-assessment.
- Accessibility and UI Polish: ensured WAI-ARIA slider attributes and keyboard navigation in `TradeoffSliderInput.jsx` and added CSS rules (`production-polish.css`) to prevent horizontal overflow on screens under 375px.
- Telemetry Wire-up: Instrumented `InsightBookmarks.jsx`, `ArchetypeComparisonView.jsx`, `GrowthExercises.jsx`, and `ResultsToolbar.jsx` (for email/download share actions) with `trackEvent` to correctly broadcast dynamic usage metrics silently.
- Input Accessibility and Touch Targets: Set a mobile-first `min-height` minimum of `48px` to `ScenarioCardInput.jsx` and added exact ARIA attributes and keyboard tracking to `TradeoffSliderInput.jsx`.
- PDF Engine Isolation: Verified lazy loading dynamic import isolation of `@react-pdf/renderer` inside `ResultsToolbar.jsx`.
- Edge Worker Updates: Broadened standard allowed CORS domains list to match `.axim.us.com`, `.pages.dev`, and `.workers.dev`. Also integrated explicit service definition tag (`service: "personality-edge"`) within `/api/health`.

- Cloudflare Worker Telemetry & Result Endpoints (`personality-edge-worker/src/index.ts`):
  - Implemented `POST /api/results/sync` handler that accepts payload and writes to Cloudflare KV with TTL.
  - Added idempotency check logic on sync endpoints.
  - Enhanced CORS headers for `http://localhost:*` local development previews.
  - Added unit tests for missing-kv handling on sync endpoint.
- Frontend Telemetry & API Bridge Activation (`src/services/telemetry.js` and `src/services/personalityApi.js`):
  - Added robust try/catch logic globally across `sendBeacon` queues to silently bypass delivery errors completely keeping UX unaffected.
  - Implemented automatic sync capabilities bridging `usePersonalityStore` `flushPendingSync` through `personalityApi.js:syncResult()`.
- UI/UX Polish & Layout Safeguards (`src/styles/production-polish.css`):
  - Enforced 44px minimum touch targets across interactive nodes (`.dilemma-card`, `.likert-node`, `.slider-thumb`, `.scenario-card`).
  - Strengthened horizontal overflow safeguards locking `.radar-wrap` and `.theta-trend-charts` to `min-width: 0` constraints specifically targeting under 375px screens preventing viewport shifting.
- Consolidated redundant ErrorBoundary components into `src/components/common/ErrorBoundary.jsx`.
- Enhanced `ErrorBoundary.jsx` fallback UI to include actions to reload or preserve session & report issue, correctly sending `react_boundary` context to `trackError`.
- `personality-edge-worker/src/index.ts`: Hardened `/api/telemetry` handler for graceful degradation on exceptions (returning 202 instead of 500), attached `Cache-Control` headers for static psychometrics data endpoints, and added AXiM Core Webhook async dispatch via `ctx.waitUntil`.
- `src/store/usePersonalityStore.js`: Added storage quota guards (`QuotaExceededError` handling) around `localStorage.setItem` to defensively clear ephemeral caches like `axim_preview_`. Strengthened `onRehydrateStorage` corrupted JSON validation, safely migrating failed schemas into a `_axim_corrupted_backup` slot.
- `src/components/personality/AssessmentFlow.jsx`: Introduced ARIA live region announcing "Question X of Y" upon advancing.
- UI Styling: Added mobile viewport clearance via `env(safe-area-inset-bottom)` inside `src/styles/production-polish.css`.

- Telemetry Hardening: Implemented comprehensive offline queue fallback in \`src/services/telemetry.js\`, adding \`requestIdleCallback\` checks and automatic retry via fetch when \`navigator.sendBeacon\` hits quota limits. Edge worker supports robust JSON array telemetry batches directly writing to \`TELEMETRY_DB\` with explicit timestamp validation.
- State Hydration Resilience: Patched \`src/components/personality/ThetaTrendCharts.jsx\` and \`src/components/personality/RadarProfileChart.jsx\` to defensively sanitize dynamic metrics against partial or corrupted store payloads. Wraps visual nodes natively in isolated \`ErrorBoundary\`.
- Micro-interaction Accessibility: Extended \`onKeyDown\` listeners in \`TradeoffSliderInput.jsx\`, \`ScenarioCardInput.jsx\`, and \`ReactionDilemmaInput.jsx\` ensuring semantic SPACE/ENTER tracking and 0-100 navigation boundaries on tradeoff inputs.
- Layout Hardening: Expanded UI standard definitions inside \`src/styles/production-polish.css\` adding strict \`--color-primary\` rules and enforcing mobile clearance across \`.assessment-actions\` dynamically via \`env(safe-area-inset-bottom)\`.
- Routing & Caching: Corrected strict preflight CORS compliance (\`Access-Control-Allow-Methods\`, \`Access-Control-Allow-Headers\`) inside the edge worker endpoint configuration. Implemented correct \`must-revalidate\` protocols over dynamic state routes while allowing standard \`max-age=3600\` on \`/api/v1/personality/benchmarks\`.

## Production Hardening Documentation

### Telemetry Activation and Retry Queue Behavior
- **Queueing Strategy**: Events are batched and queued via an offline queue (`axim_telemetry_offline_queue`). Automatic flush triggers when the queue reaches 10 items or on critical application events like `assessment_started`, `cluster_completed`, `assessment_completed`, `result_exported_pdf`, and more.
- **Delivery Mechanisms**: Prioritizes `navigator.sendBeacon()` on visibility change/unload/pagehide to ensure zero data loss during page unloads. If sendBeacon fails, falls back to `fetch` with `keepalive: true` and exponential backoff retry. Offline buffering caps at 100 items to avoid LocalStorage overload and continuously flushes upon `online` events.
- **Edge Worker Telemetry (`/api/telemetry`)**: Always responds with `204 No Content` on successful processing to optimize edge response size. Safely handles missing `KVNamespace` configurations, degrading to a 204 with degraded telemetry status HTTP headers instead of crashing.

### Zustand Schema Migration Guidelines
- **Version Enforcement**: The `usePersonalityStore` specifies `version: CURRENT_SCHEMA_VERSION`. `CURRENT_SCHEMA_VERSION` should be incremented if structural/breaking store schema changes occur.
- **Migration Execution**: The `migrate(persistedState, version)` function intercepts local state and guarantees backward compatibility mapping, dropping old properties that no longer belong, and validating integer requirements.
- **Hydration Guards**: The `onRehydrateStorage` explicitly catches corrupted JSON parse errors or corrupted shape, creating a back-up key (`_axim_corrupted_backup`) and executing a safe default `resetAssessment()` fallback. All screens verify data integrity during navigation.

### Accessibility (A11y) Checklist and Keyboard Input Contract
- **Input Components**: All custom controls (`ModernLikertInput`, `ReactionDilemmaInput`, `ScenarioCardInput`, `TradeoffSliderInput`) implement native ARIA roles (`role="radiogroup"`, `role="slider"`, `role="radio"`).
- **Keyboard Navigation**:
  - `ArrowRight`/`ArrowUp` increment values and `ArrowLeft`/`ArrowDown` decrement.
  - `Enter` and `Space` are fully mapped to select elements and fire `axim-likert-confirm` to auto-advance cards natively.
- **Focus Indicators**: Exclusively mapped `focus-visible:ring-2 focus-visible:ring-indigo-500` outline offsets exist for strict WCAG visual indicator criteria without causing layout shifts or mouse-focus visual clutter.
- `personality-edge-worker/src/index.ts`: Added `/api/score` endpoint to properly resolve frontend API fallback warnings and correctly return verification success payloads, aligned with CORS and caching logic.
- `src/components/personality/inputs/TradeoffSliderInput.jsx`: Added dynamic textual stance visual feedback badge (Strongly/Lean/Neutral) reflecting exact 0-100 values to enhance user context on the slider position.
- `src/components/personality/ResultsToolbar.jsx`: Enhanced the share experience by adding a floating visual toast notification ("Link copied to clipboard!") upon clicking the copy summary action.
- `tests/irtEngine.test.js`: Reorganized floating tradeoff normalization test to correctly nest within the primary `describe` block and added validation confirming neutral continuous slider inputs (e.g., 50) don't heavily skew the IRT theta.
- `src/store/usePersonalityStore.js`: Added exported `isItemAnswered` helper standardizing response verification across 1-5 discrete inputs and 0-100 continuous tradeoff sliders. Fixed `ARCHETYPE_REFERENCE_VECTORS` reference in error fallback.
- `src/components/personality/AssessmentFlow.jsx`, `QuestionCluster.jsx`, `AnswerReview.jsx`: Integrated `isItemAnswered` across all screens to ensure accurate progress tracking, unanswered item validation, and answer review enablement for continuous slider values.
- `src/components/personality/inputs/TradeoffSliderInput.jsx`: Added pointer capture and continuous drag-sliding interaction with safe event cleanup, aligned stance thresholds (36-65 neutral) to psychometric discretizer bounds, and updated track element styles.
- `eslint.config.js`: Restored ESLint configuration with browser and node globals, enforcing JSX hooks and code hygiene across all JS/JSX files.
- `src/components/personality/DemographicGateModal.jsx`: Fixed Escape key dismissal and outer backdrop click to invoke `onClose()` instead of bypassing validation via `onContinue()`, aligning dismiss UX and clean dependency array.
- `src/components/personality/inputs/TradeoffSliderInput.jsx`: Added `aria-valuetext` reflecting qualitative stance (`Strongly [Left]`, `Lean [Left]`, `Neutral / Balanced`, `Lean [Right]`, `Strongly [Right]`), enabling screen reader users to hear semantic stance alongside raw numeric values.
- `src/components/personality/ArchetypeConversationGuide.jsx`: Added tab-to-panel ARIA relationships (`id`, `aria-controls`, `role="tabpanel"`, `aria-labelledby`) and wired telemetry events (`conversation_guide_tab_changed`, `conversation_prompt_copied`).
- `src/components/personality/ArchetypeCompatibilityMatrix.jsx`: Added interaction telemetry (`compatibility_archetype_inspected`) reporting archetype pairs and compatibility scores.
- `src/lib/pdf/PersonalityReportDocument.jsx`: Removed DOM `ErrorBoundary` wrapper from the PDF document module so `@react-pdf/renderer` renders raw native PDF primitives without throwing DOM node mismatch exceptions during PDF export.
- `src/components/personality/DemographicGateModal.jsx`: Aligned consent copy with explicit TDPSA affirmative opt-in requirements and implemented a hard stop for respondents under 13 requiring verified parental consent in accordance with COPPA and TDPSA, preventing psychometric profiling of minors.
- `src/components/personality/ResultsToolbar.jsx`: Added `aria-modal="true"` and `aria-labelledby="email-modal-title"` attributes to the email report dialog for WCAG accessibility compliance.
- `tests/DemographicGateModal.test.jsx`: Added unit test coverage for demographic gating, validating affirmative TDPSA consent, under-13 COPPA regulatory blocks, and valid submission pathways.
- `package-lock.json` & `personality-edge-worker/src/index.ts`: Regenerated root `package-lock.json` so `tailwindcss`'s optional `yaml@2.9.1` peer is materialized and `npm ci` succeeds cleanly; updated `getCorsHeaders()` to emit `Access-Control-Allow-Origin` only for allow-listed origins (with `Vary: Origin`, including on `OPTIONS` 204 preflights) instead of falling back to `*`, with matching unit tests in `personality-edge-worker/test/index.spec.ts`.
