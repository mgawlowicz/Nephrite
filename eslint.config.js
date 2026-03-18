import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import unusedImports from 'eslint-plugin-unused-imports';

export default tseslint.config(
  {
    ignores: ['dist', 'node_modules', 'src-tauri'],
  },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.es2020,
        ...globals.node,
      },
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'unused-imports': unusedImports,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      'no-unused-vars': 'off', // Turn off base rule
      '@typescript-eslint/no-unused-vars': 'off', // Turn off TS rule in favor of unused-imports
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', {
        checksVoidReturn: {
          attributes: false, // Allow async onClick handlers in JSX (very common React pattern)
        },
      }],
      '@typescript-eslint/await-thenable': 'error',
      // Template literal expressions: allow numbers and booleans (very common in React)
      '@typescript-eslint/restrict-template-expressions': ['error', {
        allowNumber: true,
        allowBoolean: true,
      }],
      // Record<string, T> indexed access returns T (not T | undefined without noUncheckedIndexedAccess),
      // but defensive checks are still good practice. Downgrade to warn for unnecessary conditions.
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      // Prefer nullish coalescing is good but || is often intentional for falsy checks
      '@typescript-eslint/prefer-nullish-coalescing': 'warn',
      // Allow non-null assertions sparingly (common in Zustand store patterns)
      '@typescript-eslint/no-non-null-assertion': 'warn',
      // Dynamic delete is needed in store reducers
      '@typescript-eslint/no-dynamic-delete': 'off',
      // Empty functions are common for no-op callbacks
      '@typescript-eslint/no-empty-function': 'off',
      // Confusing void expression: too strict for arrow functions
      '@typescript-eslint/no-confusing-void-expression': 'off',
      // require-await: too strict for interface conformance
      '@typescript-eslint/require-await': 'warn',
      // Base-to-string: warn instead of error
      '@typescript-eslint/no-base-to-string': 'warn',
      // Unnecessary type conversions: warn
      '@typescript-eslint/no-unnecessary-type-conversion': 'warn',
    },
  }
);
