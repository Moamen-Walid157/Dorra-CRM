export type WorkOrderSaveJobStatus = "running" | "done" | "fail"

export type WorkOrderSaveJob = {
  id: string
  title: string
  label: string
  percent: number
  status: WorkOrderSaveJobStatus
  invoiceNumber?: string
  retry?: () => void
}

type Listener = () => void

let jobs: WorkOrderSaveJob[] = []
const listeners = new Set<Listener>()

function emit() {
  for (const listener of listeners) listener()
}

export function getWorkOrderSaveJobs(): WorkOrderSaveJob[] {
  return jobs
}

export function subscribeWorkOrderSaveJobs(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startWorkOrderSaveJob(title: string): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const next: WorkOrderSaveJob = {
    id,
    title,
    label: "جاري حفظ أمر الشغل",
    percent: 6,
    status: "running",
  }
  jobs = [next, ...jobs].slice(0, 6)
  emit()
  return id
}

export function updateWorkOrderSaveJob(id: string, patch: Partial<WorkOrderSaveJob>) {
  jobs = jobs.map((job) => (job.id === id ? { ...job, ...patch } : job))
  emit()
}

export function dismissWorkOrderSaveJob(id: string) {
  jobs = jobs.filter((job) => job.id !== id)
  emit()
}
