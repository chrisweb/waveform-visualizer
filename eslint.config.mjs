import { defineConfig } from 'eslint/config'
import eslintPlugin from '@eslint/js'
import { configs as tseslintConfigs } from 'typescript-eslint'
import stylisticPlugin from '@stylistic/eslint-plugin'
import globals from 'globals'

export default defineConfig([
    {
        name: 'project/ignores',
        ignores: [
            '**/node_modules',
            '**/dist',
            '**/build',
            'coverage/',
            '.test-build/',
            '.demo-build/',
            // local, git-ignored folders: plans and the agent workspace
            'plans/',
            '.superpowers/',
        ],
    },
    {
        name: 'project/recommended',
        files: ['**/*.ts', '**/*.js', '**/*.mjs'],
        extends: [
            eslintPlugin.configs.recommended,
            ...tseslintConfigs.recommended,
        ],
        plugins: {
            '@stylistic': stylisticPlugin,
        },
        languageOptions: {
            // the library and the example client run in browsers
            globals: globals.browser,
        },
        rules: {
            '@stylistic/quotes': ['error', 'single'],
            '@stylistic/semi': ['error', 'never'],
            '@typescript-eslint/naming-convention': ['error', {
                selector: 'interface',
                format: ['PascalCase'],
                custom: {
                    regex: '^I[A-Z]',
                    match: true,
                },
            }],
        },
    },
    {
        // tests, the example server and the configuration files run in Node.js
        name: 'project/node',
        files: ['test/**', 'examples/simple-waveform/server/**', 'eslint.config.mjs', 'rollup.config.ts'],
        languageOptions: {
            globals: globals.node,
        },
    },
    {
        // the browser tests run in Node.js, but the functions they pass to
        // page.evaluate() run in the browser page, where
        // test/browser/helpers/page-helpers.js defined these globals
        name: 'project/browser-tests',
        files: ['test/browser/**', 'test/example/**', 'test/demo/**'],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.browser,
                testLayout: 'readonly',
                makeCanvas: 'readonly',
                pixel: 'readonly',
                peakColumn: 'readonly',
            },
        },
    },
])
