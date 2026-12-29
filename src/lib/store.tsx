"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import {
  clearClientHealthCaches,
  fetchSession,
  signInWithPassword,
  signOutRequest,
  signUpPatientRequest,
  signUpSuperAdminRequest,
} from "@/lib/auth-client"
import {
  approveApplication,
  clearLocal,
  deleteRemote,
  fetchBootstrap,
  loadLocalDatabase,
  persistCentre,
  persistLab,
  persistPatient,
  persistSession,
  rejectApplication,
  writeLocal,
} from "@/lib/db"
import { createSeed } from "@/lib/seed"
import type {
  AccountProfile,
  BloodRecord,
  Centre,
  Database,
  DataSource,
  DialysisSession,
  Patient,
  PatientSignup,
} from "@/lib/types"

type StoreValue = {
  ready: boolean
  busy: boolean
  source: DataSource
  error: string | null
  centres: Centre[]
  patients: Patient[]
  sessions: DialysisSession[]
  labs: BloodRecord[]
  centreFilter: string
  setCentreFilter: (id: string) => void
  saveCentre: (centre: Centre, mode: "insert" | "update") => Promise<void>
  savePatient: (patient: Patient, mode: "insert" | "update") => Promise<void>
  removePatient: (id: string) => Promise<void>
  saveSession: (session: DialysisSession, mode: "insert" | "update") => Promise<void>
  removeSession: (id: string) => Promise<void>
  saveLab: (lab: BloodRecord, mode: "insert" | "update") => Promise<void>
  removeLab: (id: string) => Promise<void>
  resetLocalDemo: () => void
  accountEmail: string | null
  profile: AccountProfile | null
  applications: AccountProfile[]
  hasSuperAdmin: boolean | null
  setupError: string | null
  signIn: (email: string, password: string) => Promise<void>
  signUpPatient: (input: PatientSignup) => Promise<void>
  signUpSuperAdmin: (fullName: string, email: string, password: string) => Promise<void>
  approve: (account: AccountProfile) => Promise<void>
  reject: (userId: string) => Promise<void>
  signOut: () => Promise<void>
}

const StoreContext = createContext<StoreValue | null>(null)
const empty: Database = { centres: [], patients: [], sessions: [], labs: [] }

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Database>(empty)
  const [source, setSource] = useState<DataSource>("server")
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [centreFilter, setCentreFilter] = useState("all")
  const [accountEmail, setAccountEmail] = useState<string | null>(null)
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [applications, setApplications] = useState<AccountProfile[]>([])
  const [hasSuperAdmin, setHasSuperAdmin] = useState<boolean | null>(null)
  const [setupError, setSetupError] = useState<string | null>(null)

  const syncServerState = useCallback(async () => {
    const session = await fetchSession()
    if (session.mode === "local") {
      const localData = loadLocalDatabase()
      writeLocal(localData)
      setSource("local")
      setAccountEmail(null)
      setProfile(null)
      setApplications([])
      setHasSuperAdmin(false)
      setSetupError(null)
      setData(localData)
      setError(null)
      return
    }
    setSource("server")
    setHasSuperAdmin(session.hasSuperAdmin)
    setSetupError(session.error ?? null)
    if (!session.user) {
      setAccountEmail(null)
      setProfile(null)
      setApplications([])
      setData(empty)
      setError(null)
      return
    }
    setAccountEmail(session.user.email)
    const bootstrapped = await fetchBootstrap()
    setProfile(bootstrapped.profile)
    setApplications(bootstrapped.applications)
    setData(bootstrapped.data)
    setError(null)
  }, [])

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const session = await fetchSession()
        if (!active) return
        if (session.mode === "local") {
          const localData = loadLocalDatabase()
          writeLocal(localData)
          setSource("local")
          setAccountEmail(null)
          setProfile(null)
          setApplications([])
          setHasSuperAdmin(false)
          setSetupError(null)
          setData(localData)
          setError(null)
          return
        }
        setSource("server")
        setHasSuperAdmin(session.hasSuperAdmin)
        setSetupError(session.error ?? null)
        if (!session.user) {
          setAccountEmail(null)
          setProfile(null)
          setApplications([])
          setData(empty)
          setError(null)
          return
        }
        setAccountEmail(session.user.email)
        const bootstrapped = await fetchBootstrap()
        if (!active) return
        setProfile(bootstrapped.profile)
        setApplications(bootstrapped.applications)
        setData(bootstrapped.data)
        setError(null)
      } catch (reason: unknown) {
        if (!active) return
        setError(reason instanceof Error ? reason.message : "Gagal memuatkan sesi.")
      } finally {
        if (active) setReady(true)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const commitLocal = useCallback((next: Database) => {
    setData(next)
    writeLocal(next)
  }, [])

  const run = useCallback(
    async <T,>(work: () => Promise<T>, apply: (current: Database, result: T | null) => Database) => {
      setBusy(true)
      try {
        const result = source === "server" ? await work() : null
        setData((current) => {
          const next = apply(current, result)
          if (source === "local") writeLocal(next)
          return next
        })
      } finally {
        setBusy(false)
      }
    },
    [source],
  )

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      busy,
      source,
      error,
      centres: data.centres,
      patients: data.patients,
      sessions: data.sessions,
      labs: data.labs,
      centreFilter,
      setCentreFilter,
      saveCentre: (centre, mode) =>
        run(
          () => persistCentre(centre, mode),
          (current, saved) => {
            const record = saved ?? centre
            return {
              ...current,
              centres:
                mode === "insert"
                  ? [...current.centres, record]
                  : current.centres.map((item) => (item.id === record.id ? record : item)),
            }
          },
        ),
      savePatient: async (patient, mode) => {
        await run(
          () => persistPatient(patient, mode),
          (current, saved) => {
            const record = saved ?? patient
            return {
              ...current,
              patients:
                mode === "insert"
                  ? [...current.patients, record]
                  : current.patients.map((item) => (item.id === record.id ? record : item)),
            }
          },
        )
        setProfile((current) =>
          current && current.patientId === patient.id
            ? { ...current, dryWeightKg: patient.dryWeightKg, schedule: patient.schedule }
            : current,
        )
      },
      removePatient: (id) =>
        run(
          async () => {
            throw new Error("Pemadaman pesakit hanya tersedia dalam mod contoh tempatan.")
          },
          (current) => ({
            ...current,
            patients: current.patients.filter((patient) => patient.id !== id),
            sessions: current.sessions.filter((session) => session.patientId !== id),
            labs: current.labs.filter((lab) => lab.patientId !== id),
          }),
        ),
      saveSession: (session, mode) =>
        run(
          () => persistSession(session, mode),
          (current, saved) => {
            const record = saved ?? session
            return {
              ...current,
              sessions:
                mode === "insert"
                  ? [...current.sessions, record]
                  : current.sessions.map((item) => (item.id === record.id ? record : item)),
            }
          },
        ),
      removeSession: (id) =>
        run(
          () => deleteRemote("dialysis_sessions", id),
          (current) => ({
            ...current,
            sessions: current.sessions.filter((session) => session.id !== id),
          }),
        ),
      saveLab: (lab, mode) =>
        run(
          () => persistLab(lab, mode),
          (current, saved) => {
            const record = saved ?? lab
            return {
              ...current,
              labs:
                mode === "insert"
                  ? [...current.labs, record]
                  : current.labs.map((item) => (item.id === record.id ? record : item)),
            }
          },
        ),
      removeLab: (id) =>
        run(
          () => deleteRemote("blood_records", id),
          (current) => ({
            ...current,
            labs: current.labs.filter((lab) => lab.id !== id),
          }),
        ),
      resetLocalDemo: () => {
        const seed = createSeed()
        clearLocal()
        commitLocal(seed)
        setSource("local")
        setError(null)
        setReady(true)
      },
      accountEmail,
      profile,
      applications,
      hasSuperAdmin,
      setupError,
      signIn: async (email, password) => {
        setBusy(true)
        setError(null)
        try {
          await signInWithPassword(email, password)
          await syncServerState()
        } catch (reason: unknown) {
          const message = reason instanceof Error ? reason.message : "Log masuk gagal."
          setError(message)
          throw reason
        } finally {
          setBusy(false)
        }
      },
      signUpPatient: async (input) => {
        setBusy(true)
        setError(null)
        try {
          await signUpPatientRequest(input)
          await syncServerState()
        } catch (reason: unknown) {
          const message = reason instanceof Error ? reason.message : "Pendaftaran gagal."
          setError(message)
          throw reason
        } finally {
          setBusy(false)
        }
      },
      signUpSuperAdmin: async (fullName, email, password) => {
        setBusy(true)
        setError(null)
        try {
          await signUpSuperAdminRequest(fullName, email, password)
          await syncServerState()
        } catch (reason: unknown) {
          const message = reason instanceof Error ? reason.message : "Pendaftaran super admin gagal."
          setError(message)
          throw reason
        } finally {
          setBusy(false)
        }
      },
      approve: async (account) => {
        setBusy(true)
        try {
          await approveApplication(account.userId)
          await syncServerState()
        } finally {
          setBusy(false)
        }
      },
      reject: async (userId) => {
        setBusy(true)
        try {
          await rejectApplication(userId)
          await syncServerState()
        } finally {
          setBusy(false)
        }
      },
      signOut: async () => {
        setBusy(true)
        try {
          await signOutRequest().catch(() => {})
          await clearClientHealthCaches()
          setAccountEmail(null)
          setProfile(null)
          setApplications([])
          setData(empty)
          setError(null)
        } finally {
          setBusy(false)
        }
      },
    }),
    [accountEmail, applications, busy, centreFilter, commitLocal, data, error, hasSuperAdmin, profile, ready, run, setupError, source, syncServerState],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error("useStore mesti digunakan dalam StoreProvider.")
  return store
}
