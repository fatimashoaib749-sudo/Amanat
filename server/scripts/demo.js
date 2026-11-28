// One command for the hackathon demo:  npm run demo -w @amanat/server
// 1. Compiles the Amanat contract.
// 2. Starts a local Hardhat test chain (unless one already answers on DEMO_RPC_URL).
// 3. Starts the demo API, which deploys the contract there and seeds demo data.
// Ctrl+C stops everything. Nothing touches Avalanche or any real money.
import { compileContract, rpcUp, startLocalChain } from '../src/mvp/local-chain.js'

const rpc = process.env.DEMO_RPC_URL || 'http://127.0.0.1:8545'
await compileContract()

let chain
if (!(await rpcUp(rpc))) {
  console.log(`Starting a local Hardhat test chain on ${rpc} ...`)
  chain = await startLocalChain(new URL(rpc).port || 8545)
  chain.child.on('exit', (code) => {
    console.error(`The local chain stopped (exit ${code}).`)
    process.exit(code ?? 1)
  })
}

const stop = () => {
  chain?.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

await import('../src/mvp/index.js')
