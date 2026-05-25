import { readCsv } from "../csv.js";

export async function collectFromSeedCsv(inputPath) {
  return readCsv(inputPath);
}
