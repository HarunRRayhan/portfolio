import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import unusedImports from 'eslint-plugin-unused-imports'

// Deliberately small: rules that catch real bugs, not style. Formatting is not linted.
export default tseslint.config(
    { ignores: ['public/**', 'bootstrap/**', 'vendor/**', 'node_modules/**', 'storage/**', 'reports/**'] },
    {
        files: ['resources/js/**/*.{ts,tsx}'],
        extends: [tseslint.configs.base],
        plugins: { 'react-hooks': reactHooks, 'unused-imports': unusedImports },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'error',
            'unused-imports/no-unused-imports': 'error',
            '@typescript-eslint/no-unused-vars': ['error', { args: 'none', varsIgnorePattern: '^_', caughtErrors: 'none' }],
            'no-debugger': 'error',
            'no-dupe-keys': 'error',
            'no-unreachable': 'error',
            eqeqeq: ['error', 'smart'],
        },
    },
)
