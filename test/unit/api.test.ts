import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as api from '../../src/index.js'

test('api: the package exports the Waveform class and nothing else', () => {

    assert.deepEqual(Object.keys(api), ['Waveform'])
    assert.equal(typeof api.Waveform, 'function')

})
