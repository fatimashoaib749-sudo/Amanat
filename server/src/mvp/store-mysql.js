import mysql from 'mysql2/promise'

/**
 * MySQL storage for the demo (used when MYSQL_URL is set in server/.env).
 *
 * Stores the same off-chain text as the JSON store, in normal tables you can browse in
 * VS Code's MySQL extension, plus a COPY of every contract event (`chain_events`, and a
 * `donations` view). The copy is for viewing only: money and statuses always come from
 * the contract, and every copied row is marked `network = 'local-simulated'`.
 *
 * Tables are created automatically. Everything lives in one database (default `amanat_demo`).
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS demo_state (
     id TINYINT PRIMARY KEY,
     contract_address CHAR(42) NULL,
     genesis_hash CHAR(66) NULL,
     updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
   )`,
  `CREATE TABLE IF NOT EXISTS organisations (
     address CHAR(42) PRIMARY KEY,
     about TEXT NULL,
     city VARCHAR(80) NULL,
     province VARCHAR(80) NULL,
     CHECK (address REGEXP '^0x[0-9a-f]{40}$')
   )`,
  `CREATE TABLE IF NOT EXISTS campaigns (
     id INT UNSIGNED PRIMARY KEY,
     title VARCHAR(120) NOT NULL,
     description TEXT NULL,
     domain VARCHAR(20) NULL,
     district VARCHAR(80) NULL
   )`,
  `CREATE TABLE IF NOT EXISTS milestones (
     campaign_id INT UNSIGNED NOT NULL,
     idx SMALLINT UNSIGNED NOT NULL,
     title VARCHAR(120) NOT NULL,
     description TEXT NULL,
     PRIMARY KEY (campaign_id, idx),
     FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS proofs (
     campaign_id INT UNSIGNED NOT NULL,
     milestone_idx SMALLINT UNSIGNED NOT NULL,
     round INT UNSIGNED NOT NULL,
     label VARCHAR(200) NOT NULL,
     note TEXT NULL,
     fingerprint_of VARCHAR(40) NULL,
     PRIMARY KEY (campaign_id, milestone_idx, round),
     FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS chain_events (
     tx_hash CHAR(66) NOT NULL,
     log_index INT UNSIGNED NOT NULL,
     block_number BIGINT UNSIGNED NOT NULL,
     event_type VARCHAR(40) NOT NULL,
     campaign_id INT UNSIGNED NULL,
     args JSON NOT NULL,
     occurred_at DATETIME NOT NULL,
     network VARCHAR(20) NOT NULL DEFAULT 'local-simulated',
     PRIMARY KEY (tx_hash, log_index),
     INDEX (campaign_id, event_type)
   )`,
  `CREATE OR REPLACE VIEW donations AS
     SELECT campaign_id,
            JSON_UNQUOTE(JSON_EXTRACT(args, '$.donor')) AS donor,
            CAST(JSON_UNQUOTE(JSON_EXTRACT(args, '$.amount.avax')) AS DECIMAL(36,18)) AS amount_avax,
            tx_hash, block_number, occurred_at, network
       FROM chain_events WHERE event_type = 'Donated'`,
]

const EMPTY = () => ({ contractAddress: null, genesisHash: null, orgs: {}, campaigns: {}, proofs: {} })

export async function openMysqlStore(url) {
  const target = new URL(url)
  const database = decodeURIComponent(target.pathname.replace(/^\//, '')) || 'amanat_demo'
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error(`MySQL database name "${database}" may only contain letters, digits and _.`)

  // Create the database if needed, then connect to it.
  const server = new URL(url)
  server.pathname = '/'
  const admin = await mysql.createConnection(server.toString())
  await admin.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`)
  await admin.end()
  target.pathname = `/${database}`
  const pool = mysql.createPool({ uri: target.toString(), connectionLimit: 5, dateStrings: false })
  for (const sql of SCHEMA) await pool.query(sql)

  // Load everything into memory (demo-sized data), so reads stay synchronous.
  const data = EMPTY()
  const [[state]] = await pool.query('SELECT contract_address, genesis_hash FROM demo_state WHERE id = 1')
  data.contractAddress = state?.contract_address ?? null
  data.genesisHash = state?.genesis_hash ?? null
  for (const o of (await pool.query('SELECT * FROM organisations'))[0]) data.orgs[o.address] = { about: o.about, city: o.city, province: o.province }
  for (const c of (await pool.query('SELECT * FROM campaigns'))[0]) data.campaigns[c.id] = { title: c.title, description: c.description, domain: c.domain, district: c.district, milestones: [] }
  for (const m of (await pool.query('SELECT * FROM milestones ORDER BY campaign_id, idx'))[0]) {
    if (data.campaigns[m.campaign_id]) data.campaigns[m.campaign_id].milestones[m.idx] = { title: m.title, description: m.description }
  }
  for (const p of (await pool.query('SELECT * FROM proofs'))[0]) data.proofs[`${p.campaign_id}:${p.milestone_idx}:${p.round}`] = { label: p.label, note: p.note, fingerprintOf: p.fingerprint_of }

  async function persist() {
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await conn.query(
        'INSERT INTO demo_state (id, contract_address, genesis_hash) VALUES (1, ?, ?) ON DUPLICATE KEY UPDATE contract_address = VALUES(contract_address), genesis_hash = VALUES(genesis_hash)',
        [data.contractAddress, data.genesisHash],
      )
      for (const [address, o] of Object.entries(data.orgs)) {
        await conn.query('REPLACE INTO organisations (address, about, city, province) VALUES (?, ?, ?, ?)', [address, o.about ?? null, o.city ?? null, o.province ?? null])
      }
      for (const [id, c] of Object.entries(data.campaigns)) {
        await conn.query(
          'INSERT INTO campaigns (id, title, description, domain, district) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), domain = VALUES(domain), district = VALUES(district)',
          [Number(id), c.title, c.description ?? null, c.domain ?? null, c.district ?? null],
        )
        for (const [idx, m] of (c.milestones ?? []).entries()) {
          if (m) await conn.query('REPLACE INTO milestones (campaign_id, idx, title, description) VALUES (?, ?, ?, ?)', [Number(id), idx, m.title, m.description ?? null])
        }
      }
      for (const [key, p] of Object.entries(data.proofs)) {
        const [cid, midx, round] = key.split(':').map(Number)
        await conn.query('REPLACE INTO proofs (campaign_id, milestone_idx, round, label, note, fingerprint_of) VALUES (?, ?, ?, ?, ?, ?)', [cid, midx, round, p.label, p.note ?? null, p.fingerprintOf ?? null])
      }
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  }

  return {
    kind: 'mysql',
    database,
    get data() {
      return data
    },
    /** A fresh chain: clear the old demo's rows, then record the new contract. */
    async reset(fields) {
      for (const t of ['proofs', 'milestones', 'campaigns', 'organisations', 'chain_events']) await pool.query(`DELETE FROM ${t}`)
      Object.assign(data, EMPTY(), fields)
      await persist()
    },
    async update(fn) {
      fn(data)
      await persist()
    },
    /** Copies contract events into chain_events; already-copied events are skipped. */
    async recordEvents(rows) {
      if (!rows.length) return
      const values = rows.map((e) => [e.txHash, e.logIndex, e.blockNumber, e.type, e.campaignId, JSON.stringify(e.args), new Date(e.at), e.chain.network])
      await pool.query('INSERT IGNORE INTO chain_events (tx_hash, log_index, block_number, event_type, campaign_id, args, occurred_at, network) VALUES ?', [values])
    },
    async close() {
      await pool.end()
    },
  }
}
