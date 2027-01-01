import pkg from './package.json' with { type: 'json' }
import typescript from '@rollup/plugin-typescript'

export default {
    input: 'src/index.ts',
    output: [
        {
            file: pkg.main,
            format: 'esm',
            name: pkg.name,
            sourcemap: true
        },
    ],
    plugins: [
        typescript({
            compilerOptions: {
                rootDir: './src',
                declaration: true,
                declarationDir: './dist',
                sourceMap: true,
                // the source map contains the source code, the src folder is
                // not part of the published package
                inlineSources: true,
                // the library runs in browsers: it must compile without the Node.js types
                types: []
            },
            // resolve include / exclude against the project root, not rootDir
            filterRoot: '.',
            include: ['src/**/*.ts'],
            exclude: ['node_modules', 'dist', 'examples']
        })
    ],
}
