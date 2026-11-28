import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/**
 * Starts and stops a local Hardhat test chain (chainId 31337) in the contracts workspace.
 * Hardhat's CLI runs directly under Node (not through a shell), so stopping it really stops it.
 */
const contractsDir = fileURLToPath(new URL('../../../contracts/', import.meta.url))
const hardhatCli = fileURLToPath(new URL('../../../node_modules/hardhat/dist/src/cli.js', import.meta.url))

function run(args, stdio) {
  return spawn(process.execPath, [hardhatCli, ...args], { cwd: contractsDir, stdio })
}

export async function compileContract() {
  const p = run(['build'], 'inherit')
  const code = await new Promise((resolve) => p.on('exit', resolve))
  if (code !== 0) throw new Error('Compiling the contract failed.')
}

export async function rpcUp(rpcUrl) {
  try {
    const res = await fetch(rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }) })
    return res.ok
  } catch {
    return false
  }
}

export async function startLocalChain(port) {
  const rpcUrl = `http://127.0.0.1:${port}`
  const child = run(['node', '--port', String(port)], ['ignore', 'ignore', 'pipe'])
  let stderr = ''
  child.stderr.on('data', (d) => (stderr += d))
  for (let i = 0; i < 120; i++) {
    if (await rpcUp(rpcUrl)) return { rpcUrl, child, stop: () => child.kill() }
    if (child.exitCode !== null) break
    await new Promise((r) => setTimeout(r, 500))
  }
  child.kill()
  throw new Error(`The local chain did not start on port ${port}.\n${stderr}`)
}
