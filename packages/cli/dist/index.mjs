import { defineCommand, runMain } from "citty";
import { consola } from "consola";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { decode, encode } from "@koda-format/core";
//#region src/index.ts
const mainCommand = defineCommand({
	meta: {
		name: "koda",
		version: "0.1.0",
		description: "KODA — Knowledge-Optimized Data Architecture CLI"
	},
	args: {
		input: {
			type: "positional",
			description: "Input file path (reads from stdin if omitted)",
			required: false
		},
		encode: {
			type: "boolean",
			alias: "e",
			description: "Force encode mode (JSON → KODA)"
		},
		decode: {
			type: "boolean",
			alias: "d",
			description: "Force decode mode (KODA → JSON)"
		},
		output: {
			type: "string",
			alias: "o",
			description: "Output file path (writes to stdout if omitted)"
		},
		delimiter: {
			type: "string",
			default: ",",
			description: "Array delimiter: , (comma), \\t (tab), | (pipe)"
		},
		indent: {
			type: "string",
			default: "2",
			description: "Indentation size"
		},
		strict: {
			type: "boolean",
			default: true,
			description: "Enable strict mode for decoding"
		},
		keyFolding: {
			type: "string",
			default: "off",
			description: "Key folding mode: off, safe"
		},
		expandPaths: {
			type: "string",
			default: "off",
			description: "Path expansion mode: off, safe"
		},
		stats: {
			type: "boolean",
			default: false,
			description: "Show token statistics"
		},
		context: {
			type: "string",
			description: "Add @context directive (KEY=VALUE)"
		},
		budget: {
			type: "string",
			description: "Set @budget tokens"
		}
	},
	run({ args }) {
		try {
			let inputText;
			if (args.input && existsSync(args.input)) inputText = readFileSync(args.input, "utf-8");
			else if (args.input) {
				consola.error(`File not found: ${args.input}`);
				process.exit(1);
			} else inputText = readFileSync("/dev/stdin", "utf-8");
			const mode = detectMode(inputText, args.encode, args.decode);
			let output;
			if (mode === "encode") {
				const data = JSON.parse(inputText);
				const directives = {};
				if (args.context) {
					const pairs = args.context.split(",");
					directives.context = {};
					for (const pair of pairs) {
						const [k, v] = pair.split("=");
						if (k && v) directives.context[k.trim()] = v.trim();
					}
				}
				if (args.budget) directives.budget = { tokens: Number(args.budget) };
				output = encode(data, {
					indent: Number(args.indent),
					delimiter: parseDelimiter(args.delimiter),
					keyFolding: args.keyFolding,
					directives: Object.keys(directives).length > 0 ? directives : void 0
				});
			} else {
				const options = {
					indent: Number(args.indent),
					strict: args.strict,
					expandPaths: args.expandPaths
				};
				const result = decode(inputText, options);
				output = JSON.stringify(result, null, 2);
			}
			if (args.stats) {
				const inputTokens = Math.ceil(inputText.length / 4);
				const outputTokens = Math.ceil(output.length / 4);
				const ratio = ((1 - outputTokens / inputTokens) * 100).toFixed(1);
				consola.info(`Input:  ~${inputTokens} tokens (${inputText.length} chars)`);
				consola.info(`Output: ~${outputTokens} tokens (${output.length} chars)`);
				consola.info(`Ratio:  ${ratio}% ${mode === "encode" ? "reduction" : "expansion"}`);
			}
			if (args.output) {
				writeFileSync(args.output, output + "\n", "utf-8");
				consola.success(`Written to ${args.output}`);
			} else process.stdout.write(output + "\n");
		} catch (err) {
			consola.error(err instanceof Error ? err.message : String(err));
			process.exit(1);
		}
	}
});
function detectMode(input, forceEncode, forceDecode) {
	if (forceEncode) return "encode";
	if (forceDecode) return "decode";
	const trimmed = input.trim();
	if (trimmed.startsWith("{") || trimmed.startsWith("[")) return "encode";
	return "decode";
}
function parseDelimiter(input) {
	if (input === "\\t" || input === "tab") return "	";
	if (input === "|" || input === "pipe") return "|";
	return ",";
}
//#endregion
//#region src/cli-entry.ts
runMain(mainCommand);
//#endregion
export {};
