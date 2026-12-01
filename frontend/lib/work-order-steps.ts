import type { WorkOrder } from "@/lib/api"

export interface GeneratedWorkOrderStep {
  id: string
  title: string
}

export function generateWorkOrderSteps(workOrder: WorkOrder): GeneratedWorkOrderStep[] {
  const steps: GeneratedWorkOrderStep[] = [{ id: "start", title: "بدأ التنفيذ" }]

  const sections = workOrder.sections ?? []
  let stepIndex = 1

  for (const section of sections) {
    const sectionTitle = (section.sectionTitle ?? "").trim()
    const parts = section.parts ?? []

    const isProductSection = parts.some((part) =>
      (part.descriptionLines ?? []).some((line) => line.label === "machine_id")
    )

    if (isProductSection) {
      for (const part of parts) {
        const pl = (part.label ?? "").trim()
        const title =
          pl !== "" && pl !== sectionTitle
            ? `${sectionTitle}${sectionTitle ? " — " : ""}${pl}`
            : sectionTitle || pl
        steps.push({
          id: `section_${stepIndex}`,
          title: title || "—",
        })
        stepIndex++
      }
    } else if (sectionTitle !== "" && parts.length > 0) {
      steps.push({
        id: `section_${stepIndex}`,
        title: sectionTitle,
      })
      stepIndex++
    }
  }

  return steps
}
