'use strict';
// The mistakes a reader misses and a program doesn't: a function defined twice (the second one
// silently replaces the first), a name that doesn't exist, a repeated key. No style rules.
//   npx --yes eslint@9 scripts
const known = (names) => Object.fromEntries(names.split(/\s+/).map((n) => [n, 'readonly']));

module.exports = [
  { ignores: ['**/node_modules/**'] },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'commonjs',
      globals: known(`process console Buffer URL URLSearchParams fetch FormData Blob AbortSignal performance structuredClone
        setTimeout clearTimeout setInterval clearInterval setImmediate __dirname __filename
        window document location innerWidth innerHeight getComputedStyle requestAnimationFrame Image DOMMatrix NodeFilter Node Element`),
    },
    rules: {
      'no-redeclare': 'error',
      'no-func-assign': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-const-assign': 'error',
      'no-fallthrough': 'error',
      'no-unsafe-finally': 'error',
      'no-unsafe-negation': 'error',
      'no-empty-pattern': 'error',
      'no-sparse-arrays': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'getter-return': 'error',
    },
  },
];
