import { generateExperience } from "../_shared/ai.ts";
import { aiServices } from "../_shared/ai-services.ts";
Deno.serve((request) => generateExperience(request, aiServices()));
