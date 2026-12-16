# Testing Standards

## Structure

- Test files live in `src/__tests__/` with `*.test.ts` or `*.test.tsx` extensions.
- Every new service function must have a corresponding unit test.
- Every new utility function must have a unit test.
- Component tests render with `react-test-renderer` (see "How component tests render" below).
- Do NOT mock Firestore — use the Firebase emulator for integration tests.
- Test fixtures live in `src/__tests__/fixtures/` as exported factory functions.
- Coverage targets: 30% on first merge, growing to 70% over sprints.
- Run `npm test` before pushing.

> Line numbers above this point are referenced from `docs/ENTERPRISE_AUDIT.md` —
> append below rather than inserting into the list.

---

## Current Shape

- **204 suites / 3595 tests / 5 snapshots**, all passing. Jest with the `ts-jest`
  preset and `testEnvironment: 'node'` — **not** `jest-expo`.
- Coverage is measured over `src/utils/**`, `src/config/**`, `src/services/**`
  and `src/hooks/**` (`collectCoverageFrom` in `jest.config.js`, with `*Styles.ts`
  excluded) — about 57% of lines overall, against the 30% global threshold.
  Services and hooks sit near 30% because most of their Firestore paths are
  untested (see below). `src/lib`, `src/components` and `src/screens` are still
  outside instrumentation. CI (`.github/workflows/ci.yml`) runs on `main` and
  `dev`.
- `src/lib/imageStorage.ts` and `src/services/backup.ts` have **no tests at all**
  and carry the most native surface in the app (MediaLibrary, file system,
  document picker, sharing). Photo save/delete and backup export/import are
  verified manually. Treat changes there with corresponding care.
- No test touches a Firestore emulator today; services are tested through their
  pure selectors, with the app's own boundary modules (`@/utils/safeStorage`,
  `@/utils/networkState`, `@/utils/firestoreTimeout`) mocked so the import graph
  loads under Node.

## How component tests render

There is no global setup file and no `jest-expo` preset. The 15 component and
hook tests each:

1. Replace `react-native` wholesale via `jest.mock`, supplying string host
   elements (`'View'`, `'Text'`, …) instead of real native components.
2. Render with `jest.requireActual('react-test-renderer')` and set
   `globalThis.IS_REACT_ACT_ENVIRONMENT = true` in `beforeAll`.
3. Assert by walking the tree with `root.findAll` / `findByProps`.

`react-test-renderer` is an **explicit devDependency pinned to match `react`
exactly** (currently 19.2.3). It was previously resolved transitively via
`jest-expo`; bump it in lockstep whenever React moves, or `npm ci` will fail on
the peer range.

`@testing-library/react-native` and `@testing-library/jest-native` were declared
but never used by any test, so both were removed. Adopting React Native Testing
Library later (which would let these tests load real React Native and become a
genuine compatibility signal) means adding it back deliberately.

The hand-rolled `Probe` helpers in `src/__tests__/hooks/` capture the hook's
return value in a `useEffect`, not by assigning during render — reassigning an
outer binding mid-render is a side effect and `react-hooks/globals` reports it
as an error. Effects flush inside `act`, so the captured value is still current
by the time assertions run. `renderHook` from `@testing-library/react-native`
would replace the pattern outright if that migration ever happens.

---

## Fixture Factory Pattern

```typescript
// src/__tests__/fixtures/plant.fixtures.ts
import { Plant } from '../../types/database.types';

export function makePlant(overrides: Partial<Plant> = {}): Plant {
  return {
    id: 'test-plant-id',
    name: 'Test Tomato',
    type: 'Vegetable',
    user_id: 'test-user-id',
    created_at: new Date().toISOString(),
    ...overrides,
  };
}
```
