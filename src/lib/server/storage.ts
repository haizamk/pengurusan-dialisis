import os from "node:os"
import path from "node:path"
import { mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises"

export function labStorageDir() {
  return process.env.LAB_STORAGE_DIR?.trim() || path.join(os.tmpdir(), "ppd-lab-reports")
}

function safeSegment(value: string, fallback: string) {
  const cleaned = value.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, 80)
  return cleaned || fallback
}

function resolveSafePath(storagePath: string) {
  const base = path.resolve(/*turbopackIgnore: true*/ labStorageDir())
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "")
  if (!normalized || normalized.includes("\0")) return null
  const resolved = path.resolve(base, normalized)
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null
  return resolved
}

export async function saveLabFile(
  patientId: string,
  documentId: string,
  fileName: string,
  bytes: Uint8Array,
) {
  const safePatient = safeSegment(patientId, "pesakit")
  const safeDoc = safeSegment(documentId, "dokumen")
  const safeName = safeSegment(fileName, "laporan.pdf")
  const relativePath = path.posix.join(safePatient, safeDoc, safeName)
  const fullPath = resolveSafePath(relativePath)
  if (!fullPath) throw new Error("Laluan storan fail tidak sah.")
  await mkdir(path.dirname(fullPath), { recursive: true })
  await writeFile(fullPath, bytes)
  return relativePath
}

export async function readLabFile(storagePath: string): Promise<Uint8Array | null> {
  const fullPath = resolveSafePath(storagePath)
  if (!fullPath) return null
  try {
    const buffer = await readFile(/*turbopackIgnore: true*/ fullPath)
    return new Uint8Array(buffer)
  } catch {
    return null
  }
}

export async function deleteLabFile(storagePath: string | null | undefined) {
  if (!storagePath) return
  const fullPath = resolveSafePath(storagePath)
  if (!fullPath) return
  await rm(fullPath, { force: true }).catch(() => {})
  const docDir = path.dirname(fullPath)
  const base = path.resolve(/*turbopackIgnore: true*/ labStorageDir())
  if (docDir !== base && docDir.startsWith(base + path.sep)) {
    await rmdir(docDir).catch(() => {})
  }
}
