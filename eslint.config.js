import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'

// ESLint flat config. Os scripts/ (node, com chaves) ficam fora do âmbito;
// dist/, graphify-out/ e outros artefactos também.
export default [
  { ignores: ['dist', 'node_modules', 'graphify-out', 'others', 'supabase', 'scripts'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Padrão deliberado da app: loaders assíncronos (bootstrap, fotos,
      // catálogos) chamam setState dentro de effects. Refatorizar todos para
      // evitá-lo seria arriscado; a regra nova fica desligada até haja
      // margem para rever cada caso com calma.
      'react-hooks/set-state-in-effect': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'react-refresh/only-export-components': 'warn',
    },
  },
]
