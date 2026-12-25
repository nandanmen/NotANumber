import type { AnimationDefinition } from "../types";
import { caesarCipher } from "./caesar-cipher";

/** Every animation the animator can show, each at /__dev/animator/<id>. */
export const ANIMATIONS: AnimationDefinition[] = [caesarCipher];
