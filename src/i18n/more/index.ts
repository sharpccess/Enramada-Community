import type { MoreDict, MoreLang } from "./types";
import { M1 } from "./m1";
import { M2 } from "./m2";
import { M3 } from "./m3";
import { M4 } from "./m4";
import { M5 } from "./m5";

export type { MoreDict, MoreLang } from "./types";

const PARTS = [M1, M2, M3, M4, M5];
const LANGS: MoreLang[] = ["ko", "zh", "ja", "it", "id", "vi"];

export const MORE_DICT: MoreDict = {
  ko: {}, zh: {}, ja: {}, it: {}, id: {}, vi: {},
};

for (const lg of LANGS) {
  for (const part of PARTS) {
    Object.assign(MORE_DICT[lg], part?.[lg] ?? {});
  }
}
