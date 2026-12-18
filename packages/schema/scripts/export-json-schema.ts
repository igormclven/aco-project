import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  CaseSchema,
  DatasetMetaSchema,
  OrganizationSchema,
  PersonSchema,
  RelationshipSchema,
  SignalSchema,
  SourceSchema,
} from "../src/index";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "..", "json-schema");

const schemas = {
  "dataset-meta": DatasetMetaSchema,
  source: SourceSchema,
  person: PersonSchema,
  organization: OrganizationSchema,
  case: CaseSchema,
  relationship: RelationshipSchema,
  signal: SignalSchema,
} as const;

await mkdir(outDir, { recursive: true });

for (const [name, schema] of Object.entries(schemas)) {
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-2020-12" });
  const file = join(outDir, `${name}.schema.json`);
  await writeFile(file, `${JSON.stringify(jsonSchema, null, 2)}\n`, "utf8");
  console.log(`wrote ${file}`);
}
