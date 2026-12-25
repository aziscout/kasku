import { promises as fs } from "fs";
import path from "path";
import { createSeedData, type LocalDatabaseData } from "./seed-data";

const DATA_DIR = path.join(process.cwd(), ".kasku-local");
const DATA_FILE = path.join(DATA_DIR, "store.json");

let writeQueue: Promise<unknown> = Promise.resolve();

export async function readLocalStore(): Promise<LocalDatabaseData> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as LocalDatabaseData;
  } catch {
    const initial = createSeedData();
    await writeLocalStore(initial);
    return initial;
  }
}

export async function writeLocalStore(data: LocalDatabaseData): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpFile, DATA_FILE);
}

export async function mutateLocalStore<T>(
  fn: (data: LocalDatabaseData) => T | Promise<T>
): Promise<T> {
  const next = writeQueue.then(async () => {
    const data = await readLocalStore();
    const result = await fn(data);
    await writeLocalStore(data);
    return result;
  });
  writeQueue = next.catch(() => undefined);
  return next;
}

export async function resetLocalStore(): Promise<LocalDatabaseData> {
  return mutateLocalStore((data) => {
    const fresh = createSeedData();
    data.products = fresh.products;
    data.sales = fresh.sales;
    data.stockMovements = fresh.stockMovements;
    data.expenses = fresh.expenses;
    data.settings = fresh.settings;
    return fresh;
  });
}
