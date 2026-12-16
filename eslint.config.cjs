const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const rnPlugin = require('eslint-plugin-react-native');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  ...expoConfig,
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      '.expo/**',
      'assets/**',
      'dist/**',
      'build/**',
      'coverage/**',
      'eslint.config.cjs',
      'app.config.js',
      'metro.config.js',
    ],
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: {
      '@typescript-eslint': tsPlugin,
      'react-native': rnPlugin,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/explicit-function-return-type': [
        'warn',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      'prefer-const': 'warn',
      'no-case-declarations': 'warn',
      'import/no-named-as-default': 'off',
      'import/no-named-as-default-member': 'off',
      'react-native/no-color-literals': 'error',
      'react-native/no-inline-styles': 'error',
      'react-native/no-raw-text': ['error', { skip: ['Text'] }],

      // react-native-web does not export RN 0.86's useAnimatedValue /
      // useAnimatedValueXY. Importing them from 'react-native' type-checks and
      // passes tests, then crashes the web bundle at startup with
      // "useAnimatedValue is not a function". See src/hooks/useAnimatedValue.ts.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['useAnimatedValue', 'useAnimatedValueXY'],
              message:
                "Import from '@/hooks/useAnimatedValue' — react-native-web does not export these.",
            },
          ],
        },
      ],

      // eslint-config-expo 57 pulled in eslint-plugin-react-hooks v7, whose
      // React-Compiler-era rules flagged 214 pre-existing call sites. All six
      // were demoted to warnings during the upgrade; five have since been
      // triaged to zero and are back at "error", so a regression fails the
      // build. The handful of legitimate exceptions carry inline disables with
      // a note explaining why. Do not demote these again -- fix the call site.
      'react-hooks/refs': 'error',
      'react-hooks/preserve-manual-memoization': 'error',
      'react-hooks/globals': 'error',
      'react-hooks/immutability': 'error',
      'react-hooks/purity': 'error',

      // Still a warning. The 11 genuine findings (cascading renders from state
      // written back by an effect) are fixed; the 45 that remain are benign --
      // prop-to-state sync on a sheet opening, and async loaders whose only
      // synchronous write is a setLoading(true) the hook already initialises to
      // true. Clearing them means restructuring those sheets around a `key`
      // reset, which is its own piece of work.
      // Baseline: 0 errors, 45 warnings. A new warning is a regression.
      // See docs/IMPLEMENTATION_ROADMAP.md section 9, Post-Upgrade Backlog.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    // CLAUDE.md rules that review alone kept missing, enforced as errors on the
    // weather and rain-move code, which follows them. App-wide they would flag
    // ~520 relative parent imports, ~340 JSX arrow functions and ~25 per-call
    // date formatters in code that predates them, so they start here: add a
    // file to this list once it passes.
    files: [
      'src/services/weather.ts',
      'src/services/weatherLogic.ts',
      'src/hooks/useWeatherByPlot.ts',
      'src/hooks/useWeatherLocations.ts',
      'src/hooks/useRainMoves.ts',
      'src/utils/weatherWords.ts',
      'src/utils/weatherTone.ts',
      'src/utils/plotRainMove.ts',
      'src/utils/wateringForecast.ts',
      'src/utils/taskWeatherAdvisory.ts',
      'src/config/weatherThresholds.ts',
      'src/components/today/ForecastOverlay.tsx',
      'src/components/today/PlotCard.tsx',
      'src/components/calendar/PlotRainBannerRow.tsx',
      'src/styles/forecastOverlayStyles.ts',
      'src/styles/plotCardStyles.ts',
    ],
    rules: {
      // "No anon functions in JSX" — handlers come from useCallback.
      'react/jsx-no-bind': ['error', { ignoreRefs: true }],
      // "Imports use the @/ path alias". Restates the react-native entry from
      // the block above: a later block replaces a rule's options, not merges them.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['useAnimatedValue', 'useAnimatedValueXY'],
              message:
                "Import from '@/hooks/useAnimatedValue' — react-native-web does not export these.",
            },
          ],
          patterns: [
            {
              group: ['./*', '../*'],
              message: "Import through the '@/' path alias, not a relative path.",
            },
          ],
        },
      ],
      // "Dates … never toLocale*String(…, options) or a fresh Intl.DateTimeFormat":
      // both build a formatter on every call, slow under Hermes. Use
      // farmDateKey / formatFarmDate / @/utils/dateFormat.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/][arguments.length>=2]',
          message: 'Builds a formatter per call. Use @/utils/dateFormat (formatDate / formatTime).',
        },
        {
          selector:
            "NewExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat']",
          message: 'Builds a formatter per call. Use @/utils/dateFormat, or cache the instance.',
        },
      ],
    },
  },
  {
    // Node CLI scripts (codemap, deps check) — CommonJS, no return-type annotations
    files: ['scripts/**/*.js'],
    languageOptions: {
      globals: {
        require: 'readonly',
        module: 'readonly',
        process: 'readonly',
        console: 'readonly',
        __dirname: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },
  prettier,
]);
