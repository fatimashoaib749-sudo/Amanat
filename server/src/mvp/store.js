import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/**
 * Off-chain text for the demo (organisation descriptions, campaign titles, milestone
 * titles, proof labels), saved to a small JSON file. Money and statuses are never stored
 * here; they always come from the contract.
 * The file belongs to one chain + contract; if the local chain restarts, it starts fresh.
 */
const EMPTY = () => ({ contractAddress: null, genesisHash: null, orgs: {}, campaigns: {}, proofs: {} })

export function openStore(file) {
  let data = EMPTY()
  try {
    data = { ...EMPTY(), ...JSON.parse(readFileSync(file, 'utf8')) }
  } catch {
    // First run, or unreadable: start empty.
  }
  const save = () => {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    writeFileSync(tmp, JSON.stringify(data, null, 2))
    renameSync(tmp, file) // atomic replace, so a crash never leaves half a file
  }
  return {
    get data() {
      return data
    },
    reset(fields) {
      data = { ...EMPTY(), ...fields }
      save()
    },
    update(fn) {
      fn(data)
      save()
    },
  }
}
