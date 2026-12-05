import { z } from "zod";
import { supabase } from "../../lib/supabase";
import { readConfig } from "../../lib/config";
export type SignRequest =
  | { mode: "author"; tourId: string; assetIds: string[] }
  | { mode: "public"; shareId: string; revision: number; assetIds: string[] };
const signedSchema = z.array(
  z.object({ assetId: z.uuid(), url: z.url(), expiresAt: z.iso.datetime() }),
);
export type SignedMedia = z.infer<typeof signedSchema>[number];
const messages: Record<string, string> = {
  sign_in_required: "Please sign in again before uploading.",
  forbidden: "You do not have access to this photo.",
  publication_changed:
    "This tour has changed. Reload it to see the current photos.",
  upload_in_progress:
    "The previous upload is still processing. Wait a moment, then retry.",
  unsupported_image: "Choose a JPEG, PNG or WebP photo.",
  invalid_image: "This photo could not be processed. Choose another image.",
  request_too_large: "This photo is too large to upload.",
  animated_image: "Choose a still photo rather than an animated image.",
  temporarily_unavailable:
    "The photo service is unavailable. Please try again.",
};
export class PhotoError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
async function failure(response: Response): Promise<Error> {
  let code = "";
  try {
    code = (await response.json()).error;
  } catch {
    /* Unavailable upstream response. */
  }
  return new PhotoError(
    code,
    messages[code] ?? "The photo could not be loaded. Please try again.",
  );
}
export async function uploadPhoto(
  tourId: string,
  uploadId: string,
  image: Blob,
): Promise<{ assetId: string }> {
  const { data, error } = await supabase.functions.invoke("upload-photo", {
    body: image,
    headers: {
      "x-tour-id": tourId,
      "x-upload-id": uploadId,
      "Content-Type": "image/jpeg",
    },
  });
  if (error) {
    if (error.context instanceof Response) throw await failure(error.context);
    throw Error("The upload did not finish. Check your connection and retry.");
  }
  return z.object({ assetId: z.uuid() }).parse(data);
}
export async function signPhotos(
  request: SignRequest,
  signal?: AbortSignal,
): Promise<SignedMedia[]> {
  if (request.mode === "author") {
    const { data, error } = await supabase.functions.invoke("sign-photos", {
      body: request,
      signal,
    });
    if (error) {
      if (error.context instanceof Response) throw await failure(error.context);
      throw Error("Photos could not be loaded. Please try again.");
    }
    return signedSchema.parse(data);
  }
  const config = readConfig();
  const response = await fetch(
    config.supabaseUrl + "/functions/v1/sign-photos",
    {
      method: "POST",
      signal,
      cache: "no-store",
      headers: {
        apikey: config.publishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    },
  );
  if (!response.ok) throw await failure(response);
  return signedSchema.parse(await response.json());
}
