export type Sex = "lelaki" | "perempuan"
export type AccessType = "fistula" | "graft" | "kateter"
export type DataSource = "local" | "server"
export type AccountRole = "super_admin" | "pesakit"
export type AccountStatus = "menunggu" | "lulus" | "tolak"

export type AccountProfile = {
  userId: string
  email: string
  fullName: string
  role: AccountRole
  status: AccountStatus
  patientId: string | null
  phone: string
  sex: Sex | null
  dateOfBirth: string | null
  centreId: string | null
  dryWeightKg: number | null
  accessType: AccessType | null
  accessSite: string
  schedule: string
  diagnosis: string
  profileComplete?: boolean
  createdAt?: string | null
  reviewedAt?: string | null
}

export type PatientSignup = {
  fullName: string
  email: string
  password: string
  phone: string
  sex: Sex
  dateOfBirth: string
  centreId: string
  dryWeightKg: number
  accessType: AccessType
  accessSite: string
  schedule: string
  diagnosis: string
}

export type Centre = {
  id: string
  name: string
  city: string
  state: string
  phone: string
}

export type Patient = {
  id: string
  fullName: string
  mrn: string
  sex: Sex
  dateOfBirth: string
  phone: string
  centreId: string
  dryWeightKg: number
  accessType: AccessType
  accessSite: string
  schedule: string
  diagnosis: string
  notes: string
  active: boolean
}

export type SessionStatus = "in_progress" | "completed"

export type DialysisSession = {
  id: string
  patientId: string
  centreId: string
  sessionDate: string
  status?: SessionStatus
  arrivalWeightKg: number
  postWeightKg: number | null
  dryWeightKg: number
  durationMin: number
  systolicPre: number | null
  diastolicPre: number | null
  systolicPost: number | null
  diastolicPost: number | null
  pulsePre?: number | null
  pulsePost?: number | null
  accessCheckPre?: string
  accessCheckPost?: string
  preSymptoms?: string
  interventions?: string
  notes: string
  createdAt: string
  sessionTime?: string | null
  endTime?: string | null
  prescribedDurationMin?: number | null
  machineUfMl?: number | null
  ufTargetL?: number | null
  symptoms?: string
  updatedAt?: string | null
}

export type BloodRecord = {
  id: string
  patientId: string
  takenOn: string
  hemoglobin: number | null
  ureaPre: number | null
  ureaPost: number | null
  creatinine: number | null
  potassium: number | null
  phosphate: number | null
  calcium: number | null
  sodium: number | null
  albumin: number | null
  notes: string
  createdAt: string
}

export type Database = {
  centres: Centre[]
  patients: Patient[]
  sessions: DialysisSession[]
  labs: BloodRecord[]
}
