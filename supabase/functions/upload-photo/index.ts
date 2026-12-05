import { upload } from "../_shared/media.ts";
import { services } from "../_shared/services.ts";
Deno.serve((request) => upload(request, services()));
