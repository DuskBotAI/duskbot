import type { InstanceInfo } from "@/state/store";

/** A model id as its AI's model list names it, the id itself when no list has it. */
export function modelName(model: string, instances: readonly InstanceInfo[]): string {
  for (const instance of instances) {
    const label = instance.models?.options?.find((option) => option.id === model)?.label;
    if (label) return label;
  }
  return model;
}
