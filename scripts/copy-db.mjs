// Copies all rows from one Postgres database into another, freshly migrated, empty one
// (tables created by `payload migrate`). Used once to fill the Neon preview from the local database.
// It only inserts; it never deletes. Stops if the target already has content.
//   SRC=postgres://... DST=postgres://... node --import ./scripts/dns-neon.mjs scripts/copy-db.mjs
import pg from 'pg'

const src = new pg.Client({ connectionString: process.env.SRC })
const dst = new pg.Client({ connectionString: process.env.DST })
await src.connect()
await dst.connect()

const tablesOf = async (c) =>
  (await c.query("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE'")).rows.map((r) => r.table_name)
const colsOf = async (c, t) =>
  (await c.query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [t])).rows.map((r) => r.column_name)

const skip = new Set(['payload_migrations', 'payload_locked_documents', 'payload_locked_documents_rels'])
const srcTables = new Set(await tablesOf(src))
const tables = (await tablesOf(dst)).filter((t) => srcTables.has(t) && !skip.has(t))

for (const t of tables) {
  const n = Number((await dst.query(`select count(*) from "${t}"`)).rows[0].count)
  if (n) throw new Error(`Target table ${t} already has ${n} rows; not copying.`)
}

// Insert until every table is done (parents before children, found by retrying).
let pending = [...tables]
let round = 0
while (pending.length && round++ < 20) {
  const next = []
  for (const t of pending) {
    const dcols = new Set(await colsOf(dst, t))
    const cols = (await colsOf(src, t)).filter((c) => dcols.has(c))
    const rows = (await src.query(`select ${cols.map((c) => `"${c}"`).join(', ')} from "${t}"`)).rows
    try {
      await dst.query('begin')
      for (const r of rows) {
        const vals = cols.map((c) => (r[c] !== null && typeof r[c] === 'object' && !(r[c] instanceof Date) ? JSON.stringify(r[c]) : r[c]))
        await dst.query(`insert into "${t}" (${cols.map((c) => `"${c}"`).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, vals)
      }
      await dst.query('commit')
      console.log(`${t}: ${rows.length}`)
    } catch (e) {
      await dst.query('rollback')
      if (e.code === '23503') next.push(t) // foreign key: parent not copied yet
      else throw new Error(`${t}: ${e.message}`)
    }
  }
  pending = next
}
if (pending.length) throw new Error('could not copy: ' + pending.join(', '))

// Move id counters past the copied rows.
const seqs = (await dst.query(`select c.table_name, c.column_name, pg_get_serial_sequence('"'||c.table_name||'"', c.column_name) s
  from information_schema.columns c where c.table_schema='public' and c.column_default like 'nextval%'`)).rows
for (const { table_name: t, column_name: c, s } of seqs) {
  if (s) await dst.query(`select setval('${s}', coalesce((select max("${c}") from "${t}"), 0) + 1, false)`)
}
console.log('done')
await src.end()
await dst.end()
