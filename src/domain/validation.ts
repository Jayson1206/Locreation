import { z } from "zod";
export type ValidationIssue = { path: string; message: string };
const text = (length: number) =>
  z.string().max(length, "Use " + length + " characters or fewer.");
export const checkpointSchema = z
  .object({
    id: z.uuid(),
    title: text(160),
    coordinates: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .strict()
      .nullable(),
    locationDescription: text(2000),
    explanation: text(6000),
    activityPrompt: text(2000),
    photos: z
      .array(
        z
          .object({
            assetId: z.uuid(),
            role: z.enum(["location", "illustration"]),
            description: text(500),
            useForMatching: z.boolean().optional(),
          })
          .strict()
          .refine(
            (photo) =>
              photo.useForMatching !== true || photo.role === "location",
            {
              message: "Only location photos can be matching references.",
              path: ["useForMatching"],
            },
          ),
      )
      .max(5, "Use no more than five photos per checkpoint."),
  })
  .strict();
export const contentSchema = z
  .object({
    title: text(160),
    introduction: text(2000),
    checkpoints: z
      .array(checkpointSchema)
      .max(100, "Use no more than 100 checkpoints."),
  })
  .strict();
export function validateContent(
  content: unknown,
  mode: "draft" | "publish",
): ValidationIssue[] {
  const result = contentSchema.safeParse(content);
  if (!result.success)
    return result.error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  const required = (value: string, path: string) => {
    if (!value.trim())
      issues.push({ path, message: "This field is required to publish." });
  };
  if (mode === "publish") {
    required(result.data.title, "title");
    required(result.data.introduction, "introduction");
    if (!result.data.checkpoints.length)
      issues.push({
        path: "checkpoints",
        message: "Add at least one checkpoint.",
      });
  }
  result.data.checkpoints.forEach((c, i) => {
    const prefix = "checkpoints." + i + ".";
    if (seen.has(c.id))
      issues.push({
        path: prefix + "id",
        message: "Each checkpoint must have its own identifier.",
      });
    seen.add(c.id);
    if (mode === "publish") {
      required(c.title, prefix + "title");
      required(c.locationDescription, prefix + "locationDescription");
      required(c.explanation, prefix + "explanation");
      if (!c.coordinates)
        issues.push({
          path: prefix + "coordinates",
          message: "Place a map pin before publishing.",
        });
    }
  });
  return issues;
}
