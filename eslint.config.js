import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'contracts/artifacts', 'contracts/cache', 'contracts/types', 'server/src/generated', 'coverage']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // Backend workspaces run in Node, not the browser.
    files: ['contracts/**/*.js', 'server/**/*.js', 'shared/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['contracts/test/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.mocha } },
  },
])
