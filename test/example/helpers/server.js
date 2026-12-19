import { spawn } from 'node:child_process'
import net from 'node:net'
import { fileURLToPath } from 'node:url'

const SERVER_DIRECTORY = fileURLToPath(new URL('../../../examples/simple-waveform/server/', import.meta.url))
const START_TIMEOUT = 10000

function findFreePort() {
    return new Promise((resolve, reject) => {
        const probe = net.createServer()
        probe.on('error', reject)
        probe.listen(0, '127.0.0.1', () => {
            const { port } = probe.address()
            probe.close(() => resolve(port))
        })
    })
}

// starts the built server of the simple waveform example
// (examples/simple-waveform/server/build) on a free port, the caller has to
// call stop(), also when its tests fail
export async function startExampleServer() {
    const port = await findFreePort()
    const child = spawn(process.execPath, ['build/server.js'], {
        cwd: SERVER_DIRECTORY,
        env: { ...process.env, PORT: String(port) },
        stdio: ['ignore', 'pipe', 'pipe'],
    })
    const exited = new Promise((resolve) => child.once('exit', resolve))
    let output = ''

    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            child.kill()
            reject(new Error(`the example server did not start within ${START_TIMEOUT / 1000}s:\n${output}`))
        }, START_TIMEOUT)
        child.stdout.on('data', (chunk) => {
            output += chunk
            if (output.includes(`Server running, visit http://localhost:${port}`)) {
                clearTimeout(timer)
                resolve()
            }
        })
        child.stderr.on('data', (chunk) => { output += chunk })
        child.once('exit', (code) => {
            clearTimeout(timer)
            reject(new Error(`the example server exited (code ${code}) before it started (did "npm run example-build" run?):\n${output}`))
        })
    })

    console.log(`example server started on port ${port} (pid ${child.pid})`)

    return {
        url: `http://127.0.0.1:${port}`,
        port,
        stop: async () => {
            if (child.exitCode === null) {
                child.kill()
            }
            await exited
        },
    }
}
