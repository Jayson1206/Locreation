import { sign } from "../_shared/media.ts";
import { services } from "../_shared/services.ts";
Deno.serve((request) => sign(request, services()));
