import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildArtifacts } from "./build";
import { generateDemoDataset } from "./synthetic/generate";
import { DatasetValidationError, validateDataset } from "./validate";

export class CliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliError";
  }
}

const USAGE = `Uso:
  validate --dataset <dir>
  generate --out <dir>
  build --dataset <dir> --out <dir>

Las rutas relativas se resuelven contra la raíz del repositorio (donde está pnpm-workspace.yaml);
las rutas absolutas se usan tal cual.`;

/** Busca la raíz del repo (directorio con pnpm-workspace.yaml) caminando hacia arriba. */
export function findRepoRoot(startDir: string): string {
  let current = path.resolve(startDir);
  while (true) {
    if (existsSync(path.join(current, "pnpm-workspace.yaml"))) return current;
    const parent = path.dirname(current);
    if (parent === current) {
      throw new CliError(
        `No se encontró pnpm-workspace.yaml caminando hacia arriba desde "${startDir}"`,
      );
    }
    current = parent;
  }
}

/** Resuelve una ruta relativa contra la raíz del repo; las absolutas se respetan. */
export function resolveCliPath(input: string, repoRoot: string): string {
  if (path.isAbsolute(input)) return path.normalize(input);
  return path.resolve(repoRoot, input);
}

type Command = "validate" | "generate" | "build";

export interface ParsedCliArgs {
  command: Command;
  dataset?: string;
  out?: string;
}

export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const command = argv[0];
  if (command !== "validate" && command !== "generate" && command !== "build") {
    throw new CliError(
      command === undefined
        ? `Falta el comando.\n${USAGE}`
        : `Comando desconocido "${command}".\n${USAGE}`,
    );
  }

  const allowedFlags = new Set<string>();
  if (command === "validate" || command === "build") allowedFlags.add("--dataset");
  if (command === "generate" || command === "build") allowedFlags.add("--out");

  let dataset: string | undefined;
  let out: string | undefined;
  const args = argv.slice(1);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] as string;
    let flag = arg;
    let value: string | undefined;
    if (arg.startsWith("--") && arg.includes("=")) {
      const separator = arg.indexOf("=");
      flag = arg.slice(0, separator);
      value = arg.slice(separator + 1);
    }
    if (flag !== "--dataset" && flag !== "--out") {
      throw new CliError(`Argumento desconocido "${arg}".\n${USAGE}`);
    }
    if (!allowedFlags.has(flag)) {
      throw new CliError(`La opción ${flag} no es válida para el comando "${command}".\n${USAGE}`);
    }
    if (value === undefined) {
      const next = args[index + 1];
      if (next === undefined || next.startsWith("--")) {
        throw new CliError(`Falta el valor para ${flag}.\n${USAGE}`);
      }
      value = next;
      index += 1;
    }
    if (value.length === 0) {
      throw new CliError(`El valor de ${flag} no puede estar vacío.\n${USAGE}`);
    }
    if (flag === "--dataset") {
      dataset = value;
    } else {
      out = value;
    }
  }

  if (allowedFlags.has("--dataset") && dataset === undefined) {
    throw new CliError(`Falta la opción obligatoria --dataset.\n${USAGE}`);
  }
  if (allowedFlags.has("--out") && out === undefined) {
    throw new CliError(`Falta la opción obligatoria --out.\n${USAGE}`);
  }
  return { command, dataset, out };
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function printIssueList(
  issues: ReadonlyArray<{ code: string; file: string; id?: string; message: string }>,
): void {
  for (const issue of issues) {
    const idPart = issue.id === undefined ? "" : ` [id=${issue.id}]`;
    process.stdout.write(`  - [${issue.code}] ${issue.file}${idPart}: ${issue.message}\n`);
  }
}

async function runValidate(datasetDir: string): Promise<number> {
  const result = await validateDataset(datasetDir);
  if (result.ok && result.bundle !== null) {
    const { bundle } = result;
    process.stdout.write(`Dataset válido: ${datasetDir}\n`);
    process.stdout.write(`  personas: ${bundle.persons.length}\n`);
    process.stdout.write(`  organizaciones: ${bundle.organizations.length}\n`);
    process.stdout.write(`  casos: ${bundle.cases.length}\n`);
    process.stdout.write(`  relaciones: ${bundle.relationships.length}\n`);
    process.stdout.write(`  fuentes: ${bundle.sources.length}\n`);
    process.stdout.write(`  señalamientos: ${bundle.signals.length}\n`);
    return 0;
  }
  process.stdout.write(`Dataset inválido: ${datasetDir}\n`);
  process.stdout.write(`  ${result.issues.length} problema(s) encontrado(s):\n`);
  printIssueList(result.issues);
  return 1;
}

async function runGenerate(outDir: string): Promise<number> {
  const started = performance.now();
  const result = await generateDemoDataset({ outDir });
  const elapsed = performance.now() - started;
  process.stdout.write(`Dataset sintético generado en ${result.outDir}\n`);
  process.stdout.write(`  personas: ${result.counts.persons}\n`);
  process.stdout.write(`  organizaciones: ${result.counts.organizations}\n`);
  process.stdout.write(`  casos: ${result.counts.cases}\n`);
  process.stdout.write(`  relaciones: ${result.counts.relationships}\n`);
  process.stdout.write(`  fuentes: ${result.counts.sources}\n`);
  process.stdout.write(`  señalamientos: ${result.counts.signals}\n`);
  process.stdout.write(`  archivos escritos: ${result.filesWritten}\n`);
  process.stdout.write(`  tiempo: ${formatDuration(elapsed)}\n`);
  return 0;
}

async function runBuild(datasetDir: string, outDir: string): Promise<number> {
  const started = performance.now();
  try {
    const result = await buildArtifacts({ datasetDir, outDir });
    const elapsed = performance.now() - started;
    process.stdout.write(`Artefactos generados en ${result.outDir}\n`);
    process.stdout.write(`  metodología: ${result.methodologyVersion}\n`);
    process.stdout.write(`  buildId: ${result.buildId}\n`);
    process.stdout.write(`  personas: ${result.counts.persons}\n`);
    process.stdout.write(`  organizaciones: ${result.counts.organizations}\n`);
    process.stdout.write(`  casos: ${result.counts.cases}\n`);
    process.stdout.write(`  relaciones: ${result.counts.relationships}\n`);
    process.stdout.write(`  fuentes: ${result.counts.sources}\n`);
    process.stdout.write(`  señalamientos: ${result.counts.signals}\n`);
    process.stdout.write(`  perfiles: ${result.counts.profiles}\n`);
    process.stdout.write(`  archivos escritos: ${result.filesWritten}\n`);
    process.stdout.write(`  tiempo: ${formatDuration(elapsed)}\n`);
    return 0;
  } catch (error) {
    if (error instanceof DatasetValidationError) {
      process.stdout.write(`Dataset inválido; no se escribieron artefactos: ${datasetDir}\n`);
      process.stdout.write(`  ${error.issues.length} problema(s) encontrado(s):\n`);
      printIssueList(error.issues);
      return 1;
    }
    throw error;
  }
}

export async function main(argv: readonly string[]): Promise<number> {
  try {
    const parsed = parseCliArgs(argv);
    const repoRoot = findRepoRoot(path.dirname(fileURLToPath(import.meta.url)));
    if (parsed.command === "validate") {
      return await runValidate(resolveCliPath(parsed.dataset as string, repoRoot));
    }
    if (parsed.command === "generate") {
      return await runGenerate(resolveCliPath(parsed.out as string, repoRoot));
    }
    return await runBuild(
      resolveCliPath(parsed.dataset as string, repoRoot),
      resolveCliPath(parsed.out as string, repoRoot),
    );
  } catch (error) {
    if (error instanceof CliError) {
      process.stderr.write(`Error: ${error.message}\n`);
      return 2;
    }
    process.stderr.write(`Error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
