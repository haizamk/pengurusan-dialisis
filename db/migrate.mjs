import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"

const { Client } = pg
const databaseUrl = process.env.DATABASE_URL?.trim()

if (!databaseUrl) {
  console.log("[migrate] DATABASE_URL tidak ditetapkan; melangkau migrasi.")
  process.exit(0)
}

const here = path.dirname(fileURLToPath(import.meta.url))
const migrationsDir = path.join(here, "migrations")

async function connectWithRetry(maxAttempts = 15, delayMs = 1000) {
  let lastError = null
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 })
    try {
      await client.connect()
      return client
    } catch (error) {
      lastError = error
      await client.end().catch(() => {})
      if (attempt < maxAttempts) {
        console.log(`[migrate] Menunggu PostgreSQL (${attempt}/${maxAttempts})...`)
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }
    }
  }
  throw lastError ?? new Error("Tidak dapat menyambung ke PostgreSQL.")
}

async function main() {
  const client = await connectWithRetry()
  try {
    await client.query(`
      create table if not exists public.schema_migrations (
        version text primary key,
        applied_at timestamptz not null default now()
      )
    `)

    const appliedResult = await client.query("select version from public.schema_migrations")
    const applied = new Set(appliedResult.rows.map((row) => String(row.version)))

    const entries = await readdir(migrationsDir)
    const files = entries.filter((name) => name.endsWith(".sql")).sort()

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[migrate] Sudah dijalankan: ${file}`)
        continue
      }
      const sql = await readFile(path.join(migrationsDir, file), "utf8")
      console.log(`[migrate] Menjalankan: ${file}`)
      await client.query("begin")
      try {
        await client.query(sql)
        await client.query("insert into public.schema_migrations (version) values ($1)", [file])
        await client.query("commit")
        console.log(`[migrate] Berjaya: ${file}`)
      } catch (error) {
        await client.query("rollback")
        throw error
      }
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error("[migrate] Gagal:", error instanceof Error ? error.message : error)
  process.exit(1)
})
