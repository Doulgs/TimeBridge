import { healthSchema } from "@/schemas/health.schema";
import { apiClient } from "./api-client";

export async function getHealth() {
  return healthSchema.parse(await apiClient("/actuator/health"));
}
