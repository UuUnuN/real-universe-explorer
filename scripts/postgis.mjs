import pg from 'pg'
import fs from 'node:fs'
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required')
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  await client.query('BEGIN')
  await client.query(fs.readFileSync('scripts/init.sql', 'utf8'))
  const read = (k) => JSON.parse(fs.readFileSync('public/data/' + k + '.json'))
  for (const { key } of read('manifest').chunks) {
    const rows = read(key).map((o) => ({
      ...o,
      keywords: [o.id, o.n, o.t, o.src, o.en]
        .join('')
        .toLowerCase()
        .replace(/\s/g, '')
        .replace(/(ngc|ic|m)0+(?=\d)/g, '$1'),
    }))
    await client.query(
      `INSERT INTO sky(id,keywords,kind,pc,mass,r,spec,mag,ra,dec,obj)
  SELECT v->>'id',v->>'keywords',v->>'t',(v->>'pc')::float8,(v->>'mass')::float8,(v->>'r')::float8,v->>'spec',(v->>'mag')::float8,(v->>'ra')::float8,(v->>'dec')::float8,v-'keywords'
  FROM jsonb_array_elements($1::jsonb) v ON CONFLICT(id) DO UPDATE SET (keywords,kind,pc,mass,r,spec,mag,ra,dec,obj)=(excluded.keywords,excluded.kind,excluded.pc,excluded.mass,excluded.r,excluded.spec,excluded.mag,excluded.ra,excluded.dec,excluded.obj)`,
      [JSON.stringify(rows)],
    )
  }
  await client.query('COMMIT')
} finally {
  await client.end()
}
