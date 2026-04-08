//#region src/constants.ts
const DELIMITERS = {
	comma: ",",
	tab: "	",
	pipe: "|"
};
const DEFAULT_DELIMITER = DELIMITERS.comma;
const DIRECTIVE_BUDGET = "budget";
function resolveEncodeOptions(options) {
	return {
		indent: options?.indent ?? 2,
		delimiter: options?.delimiter ?? DEFAULT_DELIMITER,
		keyFolding: options?.keyFolding ?? "off",
		flattenDepth: options?.flattenDepth ?? Infinity,
		directives: options?.directives,
		replacer: options?.replacer
	};
}
function resolveDecodeOptions(options) {
	return {
		indent: options?.indent ?? 2,
		strict: options?.strict ?? true,
		expandPaths: options?.expandPaths ?? "off",
		parseDirectives: options?.parseDirectives ?? true
	};
}
//#endregion
//#region src/format/shared/literal-utils.ts
const NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
function parseLiteral(value) {
	if (value === "null") return null;
	if (value === "true") return true;
	if (value === "false") return false;
	if (NUMBER_RE.test(value)) return Number(value);
}
function isLiteral(value) {
	return parseLiteral(value) !== void 0 || value === "null";
}
//#endregion
//#region src/format/shared/validation.ts
const UNSAFE_VALUE_CHARS = new Set([
	":",
	"\"",
	"\\",
	"\n",
	"\r"
]);
function isSafeUnquoted(value, delimiter) {
	if (value === "" || value.startsWith(" ") || value.endsWith(" ") || value.startsWith("\"")) return false;
	for (const char of value) if (char === delimiter || UNSAFE_VALUE_CHARS.has(char)) return false;
	return true;
}
const UNSAFE_KEY_RE = /[\s:[\]{}",\\]/;
function isValidUnquotedKey(key) {
	if (key === "") return false;
	return !UNSAFE_KEY_RE.test(key);
}
//#endregion
//#region src/format/shared/string-utils.ts
const ESCAPE_MAP = {
	"\\": "\\\\",
	"\"": "\\\"",
	"\n": "\\n",
	"\r": "\\r",
	"	": "\\t"
};
const UNESCAPE_MAP = {
	"\\": "\\",
	"\"": "\"",
	"n": "\n",
	"r": "\r",
	"t": "	"
};
function escapeString(value) {
	let result = "";
	for (const char of value) result += ESCAPE_MAP[char] ?? char;
	return result;
}
function unescapeString(value) {
	let result = "";
	let i = 0;
	while (i < value.length) if (value[i] === "\\" && i + 1 < value.length) {
		const next = value[i + 1];
		result += UNESCAPE_MAP[next] ?? next;
		i += 2;
	} else {
		result += value[i];
		i++;
	}
	return result;
}
//#endregion
//#region src/format/encode/primitives.ts
function encodePrimitive(value, delimiter) {
	if (value === null) return "null";
	if (typeof value === "boolean") return String(value);
	if (typeof value === "number") return String(value);
	if (value === "" || isLiteral(value) || !isSafeUnquoted(value, delimiter)) return `"${escapeString(value)}"`;
	return value;
}
function encodeKey(key) {
	if (key === "" || !isValidUnquotedKey(key)) return `"${escapeString(key)}"`;
	return key;
}
function encodeAndJoinPrimitives(values, delimiter) {
	const separator = delimiter === "," ? ", " : delimiter;
	return values.map((v) => encodePrimitive(v, delimiter)).join(separator);
}
function formatArrayHeader(length, fields) {
	let header = `[${length}]`;
	if (fields && fields.length > 0) header += `{${fields.join(",")}}`;
	return header;
}
//#endregion
//#region src/format/encode/normalize.ts
function normalizeValue(value) {
	if (value === void 0) return null;
	if (value === null) return null;
	if (typeof value === "number") {
		if (Number.isNaN(value) || !Number.isFinite(value)) return null;
		if (Object.is(value, -0)) return 0;
		return value;
	}
	if (typeof value === "string" || typeof value === "boolean") return value;
	if (value instanceof Date) return value.toISOString();
	if (Array.isArray(value)) return value.map((item) => normalizeValue(item));
	if (typeof value === "object") {
		const result = {};
		for (const [k, v] of Object.entries(value)) result[k] = normalizeValue(v);
		return result;
	}
	return null;
}
//#endregion
//#region src/format/encode/replacer.ts
function applyReplacer(key, value, replacer) {
	if (!replacer) return value;
	return replacer(key, value);
}
//#endregion
//#region src/format/encode/folding.ts
function foldKeys(obj, maxDepth) {
	const results = [];
	for (const [key, value] of Object.entries(obj)) {
		if (value === void 0) continue;
		const segments = [key];
		let current = value;
		while (segments.length - 1 < maxDepth && typeof current === "object" && current !== null && !Array.isArray(current)) {
			const innerKeys = Object.keys(current);
			if (innerKeys.length !== 1) break;
			segments.push(innerKeys[0]);
			current = current[innerKeys[0]];
		}
		results.push({
			path: segments.join("."),
			value: current
		});
	}
	return results;
}
//#endregion
//#region src/format/directives/emitter.ts
function emitPairs(pairs) {
	return Object.entries(pairs).map(([k, v]) => `${k}=${v}`).join(" ");
}
function emitDirectives(directives) {
	const lines = [];
	if (directives.context && Object.keys(directives.context).length > 0) lines.push(`@context ${emitPairs(directives.context)}`);
	if (directives.budget) lines.push(`@budget tokens=${directives.budget.tokens}`);
	if (directives.schema && Object.keys(directives.schema).length > 0) lines.push(`@schema ${emitPairs(directives.schema)}`);
	if (directives.priority && Object.keys(directives.priority).length > 0) lines.push(`@priority ${emitPairs(directives.priority)}`);
	return lines;
}
//#endregion
//#region src/format/encode/encoders.ts
function encodeToKoda(input, options) {
	return [...encodeToKodaLines(input, options)].join("\n");
}
function* encodeToKodaLines(input, options) {
	const resolved = resolveEncodeOptions(options);
	const value = applyReplacer("", normalizeValue(input), resolved.replacer) ?? null;
	if (resolved.directives) {
		const directiveLines = emitDirectives(resolved.directives);
		if (directiveLines.length > 0) {
			for (const line of directiveLines) yield line;
			yield "";
		}
	}
	yield* encodeValue(value, 0, resolved);
}
function* encodeValue(value, depth, options) {
	if (value === null || typeof value !== "object") {
		yield encodePrimitive(value, options.delimiter);
		return;
	}
	if (Array.isArray(value)) {
		for (const item of value) {
			const indent = " ".repeat(depth * options.indent);
			if (item === null || typeof item !== "object") yield `${indent}- ${encodePrimitive(item, options.delimiter)}`;
			else {
				yield `${indent}-`;
				yield* encodeValue(item, depth + 1, options);
			}
		}
		return;
	}
	const obj = value;
	if (options.keyFolding === "safe") {
		const folded = foldKeys(obj, options.flattenDepth);
		for (const entry of folded) yield* encodeKeyValue(entry.path, entry.value, depth, options);
	} else for (const [key, val] of Object.entries(obj)) {
		if (val === void 0) continue;
		yield* encodeKeyValue(key, val, depth, options);
	}
}
function* encodeKeyValue(key, value, depth, options) {
	const indent = " ".repeat(depth * options.indent);
	const encodedKey = encodeKey(key);
	if (value === null || typeof value !== "object") {
		yield `${indent}${encodedKey}: ${encodePrimitive(value, options.delimiter)}`;
		return;
	}
	if (Array.isArray(value)) {
		const arr = value;
		if (arr.length === 0) {
			yield `${indent}${encodedKey}[0]:`;
			return;
		}
		if (arr.every((item) => item === null || typeof item !== "object")) {
			yield `${indent}${encodedKey}${formatArrayHeader(arr.length)}: ${encodeAndJoinPrimitives(arr, options.delimiter)}`;
			return;
		}
		const fields = getUniformFields(arr);
		if (fields) {
			yield `${indent}${encodedKey}${formatArrayHeader(arr.length, fields)}:`;
			for (const item of arr) {
				const obj = item;
				const values = fields.map((f) => obj[f] ?? null);
				yield `${indent}${" ".repeat(options.indent)}- ${encodeAndJoinPrimitives(values, options.delimiter)}`;
			}
			return;
		}
		yield `${indent}${encodedKey}[${arr.length}]:`;
		for (const item of arr) if (item === null || typeof item !== "object") yield `${indent}${" ".repeat(options.indent)}- ${encodePrimitive(item, options.delimiter)}`;
		else {
			yield `${indent}${" ".repeat(options.indent)}-`;
			yield* encodeValue(item, depth + 2, options);
		}
		return;
	}
	yield `${indent}${encodedKey}:`;
	yield* encodeValue(value, depth + 1, options);
}
function getUniformFields(arr) {
	if (arr.length === 0) return null;
	let fields = null;
	for (const item of arr) {
		if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
		const keys = Object.keys(item);
		if (fields === null) fields = keys;
		else if (keys.length !== fields.length || !keys.every((k, i) => k === fields[i])) return null;
		for (const val of Object.values(item)) if (typeof val === "object" && val !== null) return null;
	}
	return fields;
}
//#endregion
//#region src/format/decode/parser.ts
/**
* Parses `[N]` or `[N]{field1,field2}` into count and optional fields.
*/
function parseArrayHeader(header) {
	const match = header.match(/^\[(\d+)\](?:\{([^}]*)\})?$/);
	if (!match) return null;
	const count = Number(match[1]);
	const fieldsRaw = match[2];
	return {
		count,
		fields: fieldsRaw !== void 0 ? fieldsRaw.split(",").map((f) => f.trim()) : void 0
	};
}
/**
* Splits a delimited string respecting quoted segments.
*/
function parseDelimitedValues(input, delimiter) {
	const values = [];
	let current = "";
	let inQuote = false;
	let i = 0;
	while (i < input.length) {
		const ch = input[i];
		if (inQuote) {
			if (ch === "\\" && i + 1 < input.length) {
				current += ch + input[i + 1];
				i += 2;
				continue;
			}
			if (ch === "\"") {
				inQuote = false;
				i++;
				continue;
			}
			current += ch;
			i++;
			continue;
		}
		if (ch === "\"") {
			inQuote = true;
			i++;
			continue;
		}
		if (ch === delimiter) {
			values.push(current.trim());
			current = "";
			i++;
			if (delimiter === "," && i < input.length && input[i] === " ") i++;
			continue;
		}
		current += ch;
		i++;
	}
	values.push(current.trim());
	return values.map((v) => unescapeString(v));
}
//#endregion
//#region src/format/decode/scanner.ts
function getIndentLevel(line, indent) {
	let spaces = 0;
	while (spaces < line.length && line[spaces] === " ") spaces++;
	return Math.floor(spaces / indent);
}
function scanLine(line, indent) {
	if (line.trim() === "") return { type: "empty" };
	if (line.startsWith("@")) return {
		type: "directive",
		raw: line
	};
	const depth = getIndentLevel(line, indent);
	const trimmed = line.trimStart();
	if (trimmed === "-") return {
		type: "listMarker",
		depth
	};
	if (trimmed.startsWith("- ")) return {
		type: "listItem",
		depth,
		value: trimmed.slice(2)
	};
	let key;
	let rest;
	if (trimmed.startsWith("\"")) {
		const closeQuote = trimmed.indexOf("\"", 1);
		if (closeQuote === -1) return {
			type: "keyOnly",
			depth,
			key: trimmed
		};
		key = trimmed.slice(1, closeQuote);
		rest = trimmed.slice(closeQuote + 1);
	} else {
		let colonIdx = -1;
		let bracketIdx = -1;
		for (let i = 0; i < trimmed.length; i++) {
			if (trimmed[i] === ":" && colonIdx === -1) {
				colonIdx = i;
				break;
			}
			if (trimmed[i] === "[" && bracketIdx === -1) {
				bracketIdx = i;
				break;
			}
		}
		if (bracketIdx !== -1) {
			key = trimmed.slice(0, bracketIdx);
			rest = trimmed.slice(bracketIdx);
		} else if (colonIdx !== -1) {
			key = trimmed.slice(0, colonIdx);
			rest = trimmed.slice(colonIdx);
		} else return {
			type: "keyOnly",
			depth,
			key: trimmed
		};
	}
	if (rest.startsWith("[")) {
		const closeBracket = rest.indexOf("]");
		if (closeBracket === -1) return {
			type: "keyOnly",
			depth,
			key
		};
		let headerEnd = closeBracket + 1;
		if (rest[headerEnd] === "{") {
			const closeBrace = rest.indexOf("}", headerEnd);
			if (closeBrace !== -1) headerEnd = closeBrace + 1;
		}
		const parsed = parseArrayHeader(rest.slice(0, headerEnd));
		if (!parsed) return {
			type: "keyOnly",
			depth,
			key
		};
		const afterHeader = rest.slice(headerEnd);
		if (!afterHeader.startsWith(":")) return {
			type: "keyOnly",
			depth,
			key
		};
		const afterColon = afterHeader.slice(1).trim();
		if (afterColon === "") {
			if (parsed.fields) return {
				type: "arrayHeader",
				depth,
				key,
				count: parsed.count,
				fields: parsed.fields
			};
			return {
				type: "arrayHeader",
				depth,
				key,
				count: parsed.count,
				fields: []
			};
		}
		return {
			type: "arrayInline",
			depth,
			key,
			count: parsed.count,
			fields: parsed.fields,
			value: afterColon
		};
	}
	if (rest.startsWith(":")) {
		const afterColon = rest.slice(1);
		if (afterColon === "") return {
			type: "keyOnly",
			depth,
			key
		};
		const value = afterColon.trimStart();
		if (value === "") return {
			type: "keyOnly",
			depth,
			key
		};
		return {
			type: "keyValue",
			depth,
			key,
			value
		};
	}
	return {
		type: "keyOnly",
		depth,
		key
	};
}
//#endregion
//#region src/format/decode/event-builder.ts
function parseValueString(raw) {
	const trimmed = raw.trim();
	if (trimmed.startsWith("\"") && trimmed.endsWith("\"")) return unescapeString(trimmed.slice(1, -1));
	if (trimmed === "null") return null;
	const literal = parseLiteral(trimmed);
	if (literal !== void 0) return literal;
	return trimmed;
}
//#endregion
//#region src/format/decode/expand.ts
function expandPaths(obj) {
	const result = {};
	for (const [key, value] of Object.entries(obj)) {
		if (value === void 0) continue;
		if (key.includes(".")) {
			const segments = key.split(".");
			let current = result;
			for (let i = 0; i < segments.length - 1; i++) {
				const seg = segments[i];
				if (!(seg in current) || typeof current[seg] !== "object" || current[seg] === null || Array.isArray(current[seg])) current[seg] = {};
				current = current[seg];
			}
			current[segments[segments.length - 1]] = value;
		} else result[key] = value;
	}
	return result;
}
//#endregion
//#region src/format/decode/validation.ts
function validateArrayCount(expected, actual, key) {
	if (expected !== actual) throw new Error(`Array "${key}" declared ${expected} items but found ${actual}`);
}
//#endregion
//#region src/format/directives/parser.ts
function parseDirectiveLine(line) {
	if (!line.startsWith("@")) return null;
	const spaceIndex = line.indexOf(" ");
	if (spaceIndex === -1) return null;
	const name = line.slice(1, spaceIndex);
	const rest = line.slice(spaceIndex + 1);
	const params = {};
	for (const pair of rest.split(" ")) {
		const eqIndex = pair.indexOf("=");
		if (eqIndex === -1) continue;
		const key = pair.slice(0, eqIndex);
		params[key] = pair.slice(eqIndex + 1);
	}
	return {
		name,
		params
	};
}
function parseAllDirectives(lines) {
	const result = {};
	for (const line of lines) {
		const directive = parseDirectiveLine(line);
		if (!directive) continue;
		switch (directive.name) {
			case "context":
				result.context = directive.params;
				break;
			case DIRECTIVE_BUDGET:
				result.budget = { tokens: Number(directive.params["tokens"]) };
				break;
			case "schema":
				result.schema = directive.params;
				break;
			case "priority":
				result.priority = directive.params;
				break;
		}
	}
	return result;
}
//#endregion
//#region src/format/decode/decoders.ts
function decodeKoda(input, options) {
	const resolved = resolveDecodeOptions(options);
	const lines = input.split("\n");
	const directiveLines = [];
	let dataStart = 0;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (line.startsWith("@")) {
			directiveLines.push(line);
			dataStart = i + 1;
		} else if (line.trim() === "" && directiveLines.length > 0) {
			dataStart = i + 1;
			break;
		} else break;
	}
	const directives = resolved.parseDirectives ? parseAllDirectives(directiveLines) : {};
	const dataLines = lines.slice(dataStart);
	while (dataLines.length > 0 && dataLines[dataLines.length - 1].trim() === "") dataLines.pop();
	if (dataLines.length === 0) return {
		value: null,
		directives
	};
	if (dataLines.length === 1) {
		const scanned = scanLine(dataLines[0], resolved.indent);
		if (scanned.type === "keyValue") {
			let obj = { [scanned.key]: parseValueString(scanned.value) };
			if (resolved.expandPaths === "safe") obj = expandPaths(obj);
			return {
				value: obj,
				directives
			};
		}
		if (scanned.type === "arrayInline") {
			const values = parseDelimitedValues(scanned.value, ",").map((v) => parseValueString(v));
			if (resolved.strict) validateArrayCount(scanned.count, values.length, scanned.key);
			return {
				value: { [scanned.key]: values },
				directives
			};
		}
		return {
			value: parseValueString(dataLines[0]),
			directives
		};
	}
	let value = parseObject({
		lines: dataLines,
		pos: 0
	}, 0, resolved);
	if (resolved.expandPaths === "safe" && typeof value === "object" && value !== null && !Array.isArray(value)) value = expandPaths(value);
	return {
		value,
		directives
	};
}
function parseObject(cursor, depth, options) {
	const result = {};
	while (cursor.pos < cursor.lines.length) {
		const line = cursor.lines[cursor.pos];
		const scanned = scanLine(line, options.indent);
		if (scanned.type === "empty") {
			cursor.pos++;
			continue;
		}
		if ("depth" in scanned && scanned.depth < depth) break;
		if (scanned.type === "keyValue" && scanned.depth === depth) {
			result[scanned.key] = parseValueString(scanned.value);
			cursor.pos++;
			continue;
		}
		if (scanned.type === "keyOnly" && scanned.depth === depth) {
			cursor.pos++;
			result[scanned.key] = parseObject(cursor, depth + 1, options);
			continue;
		}
		if (scanned.type === "arrayInline" && scanned.depth === depth) {
			if (scanned.fields && scanned.fields.length > 0) {
				const rawValues = parseDelimitedValues(scanned.value, ",");
				const row = {};
				for (let f = 0; f < scanned.fields.length; f++) row[scanned.fields[f]] = parseValueString(rawValues[f] ?? "");
				if (options.strict) validateArrayCount(scanned.count, 1, scanned.key);
				result[scanned.key] = [row];
			} else {
				const values = parseDelimitedValues(scanned.value, ",").map((v) => parseValueString(v));
				if (options.strict) validateArrayCount(scanned.count, values.length, scanned.key);
				result[scanned.key] = values;
			}
			cursor.pos++;
			continue;
		}
		if (scanned.type === "arrayHeader" && scanned.depth === depth) {
			const { key, count, fields } = scanned;
			cursor.pos++;
			result[key] = parseArrayRows(cursor, depth + 1, fields, count, key, options);
			continue;
		}
		cursor.pos++;
	}
	return result;
}
function parseArrayRows(cursor, depth, fields, count, key, options) {
	const items = [];
	while (cursor.pos < cursor.lines.length) {
		const line = cursor.lines[cursor.pos];
		const scanned = scanLine(line, options.indent);
		if (scanned.type === "empty") {
			cursor.pos++;
			continue;
		}
		if ("depth" in scanned && scanned.depth < depth) break;
		if (scanned.type === "listItem" && scanned.depth === depth) {
			if (fields.length > 0) {
				const rawValues = parseDelimitedValues(scanned.value, ",");
				const row = {};
				for (let f = 0; f < fields.length; f++) row[fields[f]] = parseValueString(rawValues[f] ?? "");
				items.push(row);
			} else items.push(parseValueString(scanned.value));
			cursor.pos++;
			continue;
		}
		if (scanned.type === "listMarker" && scanned.depth === depth) {
			cursor.pos++;
			items.push(parseObject(cursor, depth + 1, options));
			continue;
		}
		break;
	}
	if (options.strict) validateArrayCount(count, items.length, key);
	return items;
}
//#endregion
//#region src/template/parser.ts
const SLOT_RE = /\{\{(\w+):(\w+)(?:\s*\|([^}]*))?\}\}/g;
const DIRECTIVE_RE = /^@(\w+)\s+(.+)$/;
function parseTemplate(source) {
	const lines = source.split("\n");
	const directives = {};
	const contentLines = [];
	let inDirectives = true;
	for (const line of lines) {
		const trimmed = line.trim();
		if (inDirectives && trimmed === "") continue;
		if (inDirectives && trimmed.startsWith("@")) {
			const match = trimmed.match(DIRECTIVE_RE);
			if (match) {
				const [, name, value] = match;
				switch (name) {
					case "template":
						directives.template = value;
						break;
					case "model":
						directives.model = value;
						break;
					case "budget": {
						const tokensMatch = value.match(/tokens=(\d+)/);
						if (tokensMatch) directives.budget = Number(tokensMatch[1]);
						break;
					}
				}
				continue;
			}
		}
		inDirectives = false;
		contentLines.push(line);
	}
	const content = contentLines.join("\n");
	const segments = [];
	let lastIndex = 0;
	SLOT_RE.lastIndex = 0;
	let match;
	while ((match = SLOT_RE.exec(content)) !== null) {
		if (match.index > lastIndex) segments.push({
			type: "text",
			content: content.slice(lastIndex, match.index)
		});
		const slotType = match[1];
		const name = match[2];
		const paramsStr = match[3];
		const params = {};
		if (paramsStr) for (const part of paramsStr.split("|")) {
			const eqIdx = part.trim().indexOf("=");
			if (eqIdx !== -1) params[part.trim().slice(0, eqIdx).trim()] = part.trim().slice(eqIdx + 1).trim();
		}
		segments.push({
			type: "slot",
			slot: {
				type: slotType,
				name,
				params
			}
		});
		lastIndex = match.index + match[0].length;
	}
	if (lastIndex < content.length) segments.push({
		type: "text",
		content: content.slice(lastIndex)
	});
	return {
		directives,
		segments
	};
}
//#endregion
//#region src/template/slots.ts
function resolveSlot(slot, context) {
	switch (slot.type) {
		case "data": {
			const data = context.data?.[slot.name];
			if (data === void 0) return "";
			return encodeToKoda(data);
		}
		case "context":
			if (slot.name === "tenant" && context.tenant) return Object.entries(context.tenant).map(([k, v]) => `${k}: ${v}`).join("\n");
			return context.tenant?.[slot.name] ?? "";
		case "input": return context.input?.[slot.name] ?? "";
		case "schema": {
			const schema = context.schema?.[slot.name];
			if (!schema) return "";
			return formatSchemaForLLM(schema);
		}
		case "include": return `[include: ${slot.name}]`;
		default: return "";
	}
}
function formatSchemaForLLM(schema) {
	const lines = ["Respond with a JSON object with these fields:"];
	for (const [key, def] of Object.entries(schema)) {
		const req = def.required ? " (required)" : " (optional)";
		let desc = `- ${key}: ${def.type}${req}`;
		if (def.description) desc += ` — ${def.description}`;
		if (def.properties) desc += ` with fields: ${Object.keys(def.properties).join(", ")}`;
		if (def.items) desc += ` of ${def.items.type ?? "items"}`;
		if (def.maxItems) desc += ` (max ${def.maxItems})`;
		lines.push(desc);
	}
	return lines.join("\n");
}
//#endregion
//#region src/template/budget.ts
function defaultTokenCounter(text) {
	return Math.ceil(text.length / 4);
}
const PRIORITY_ORDER = [
	"low",
	"medium",
	"high"
];
function applyBudget(sections, budget, counter = defaultTokenCounter) {
	const measured = sections.map((s) => ({
		...s,
		tokenCount: counter(s.content)
	}));
	let totalTokens = measured.reduce((sum, s) => sum + s.tokenCount, 0);
	if (totalTokens <= budget) return {
		sections: measured,
		truncated: [],
		totalTokens
	};
	const truncated = [];
	const result = [...measured];
	for (const priority of PRIORITY_ORDER) {
		if (totalTokens <= budget) break;
		for (let i = result.length - 1; i >= 0; i--) {
			if (totalTokens <= budget) break;
			const section = result[i];
			if (section.priority !== priority) continue;
			if (section.isTabular && section.rowCount && section.rowCount > 1) {
				const lines = section.content.split("\n");
				while (totalTokens > budget && lines.length > 1) {
					const removedTokens = counter(lines.pop());
					totalTokens -= removedTokens;
				}
				section.content = lines.join("\n");
				section.tokenCount = counter(section.content);
				truncated.push({
					slotName: section.slotName ?? `section-${i}`,
					reason: `Truncated rows (priority: ${priority})`,
					removedTokens: measured[i].tokenCount - section.tokenCount
				});
			} else {
				truncated.push({
					slotName: section.slotName ?? `section-${i}`,
					reason: `Removed (priority: ${priority}, over budget)`,
					removedTokens: section.tokenCount
				});
				totalTokens -= section.tokenCount;
				section.content = "";
				section.tokenCount = 0;
			}
		}
	}
	return {
		sections: result,
		truncated,
		totalTokens
	};
}
//#endregion
//#region src/template/renderer.ts
var KodaTemplate = class KodaTemplate {
	ast;
	counter;
	constructor(ast, counter) {
		this.ast = ast;
		this.counter = counter ?? defaultTokenCounter;
	}
	static define(source, counter) {
		return new KodaTemplate(parseTemplate(source), counter);
	}
	static load(_name) {
		throw new Error(`Template loading from files not yet implemented. Use KodaTemplate.define() instead.`);
	}
	render(context) {
		const sections = [];
		for (const segment of this.ast.segments) if (segment.type === "text") {
			const trimmed = segment.content;
			if (trimmed.trim() === "") continue;
			sections.push({
				content: trimmed,
				tokenCount: this.counter(trimmed),
				priority: "high"
			});
		} else {
			const resolved = resolveSlot(segment.slot, context);
			if (resolved === "") continue;
			const priority = segment.slot.params["priority"] ?? "medium";
			const isTabular = resolved.includes("{") && resolved.includes("}:");
			const rowCount = isTabular ? resolved.split("\n").filter((l) => l.trimStart().startsWith("-")).length : void 0;
			sections.push({
				content: resolved,
				tokenCount: this.counter(resolved),
				priority,
				slotName: segment.slot.name,
				isTabular,
				rowCount
			});
		}
		let truncated = [];
		let finalSections = sections;
		if (this.ast.directives.budget) {
			const result = applyBudget(sections, this.ast.directives.budget, this.counter);
			finalSections = result.sections;
			truncated = result.truncated;
		}
		const text = finalSections.map((s) => s.content).filter((c) => c.trim() !== "").join("\n\n");
		const tokenCount = this.counter(text);
		const metadata = {};
		if (this.ast.directives.template) metadata["template"] = this.ast.directives.template;
		if (this.ast.directives.model) metadata["model"] = this.ast.directives.model;
		return {
			text,
			tokenCount,
			truncated,
			metadata
		};
	}
};
//#endregion
//#region src/parse/schema.ts
var KodaSchema = class KodaSchema {
	definition;
	constructor(definition) {
		this.definition = definition;
	}
	static define(definition) {
		return new KodaSchema(definition);
	}
	static toJsonSchema(schema) {
		const properties = {};
		const required = [];
		for (const [key, field] of Object.entries(schema.definition)) {
			properties[key] = fieldToJsonSchema(field);
			if (field.required) required.push(key);
		}
		return {
			type: "object",
			properties,
			...required.length > 0 ? { required } : {}
		};
	}
	static fromJsonSchema(jsonSchema) {
		const props = jsonSchema["properties"] ?? {};
		const req = jsonSchema["required"] ?? [];
		const definition = {};
		for (const [key, prop] of Object.entries(props)) definition[key] = jsonSchemaToField(prop, req.includes(key));
		return new KodaSchema(definition);
	}
};
function fieldToJsonSchema(field) {
	const result = { type: field.type === "integer" ? "integer" : field.type };
	if (field.description) result["description"] = field.description;
	if (field.enum) result["enum"] = field.enum;
	if (field.items) result["items"] = fieldToJsonSchema(field.items);
	if (field.properties) {
		const nested = KodaSchema.define(field.properties);
		const sub = KodaSchema.toJsonSchema(nested);
		result["properties"] = sub["properties"];
		if (sub["required"]) result["required"] = sub["required"];
	}
	if (field.maxItems !== void 0) result["maxItems"] = field.maxItems;
	if (field.minItems !== void 0) result["minItems"] = field.minItems;
	return result;
}
function jsonSchemaToField(prop, isRequired) {
	const field = { type: prop["type"] ?? "string" };
	if (isRequired) field.required = true;
	if (prop["description"]) field.description = prop["description"];
	if (prop["enum"]) field.enum = prop["enum"];
	if (prop["items"]) field.items = jsonSchemaToField(prop["items"], false);
	if (prop["properties"]) field.properties = KodaSchema.fromJsonSchema({
		properties: prop["properties"],
		required: prop["required"]
	}).definition;
	if (prop["maxItems"] !== void 0) field.maxItems = prop["maxItems"];
	if (prop["minItems"] !== void 0) field.minItems = prop["minItems"];
	return field;
}
//#endregion
//#region src/parse/validator.ts
function validate(data, schema) {
	const errors = [];
	validateObject(data, schema.definition, "", errors);
	return {
		valid: errors.length === 0,
		errors
	};
}
function validateObject(data, definition, basePath, errors) {
	if (typeof data !== "object" || data === null || Array.isArray(data)) {
		errors.push({
			path: basePath || "$",
			message: "Expected object",
			expected: "object",
			received: typeof data
		});
		return;
	}
	const obj = data;
	for (const [key, field] of Object.entries(definition)) {
		const path = basePath ? `${basePath}.${key}` : key;
		const value = obj[key];
		if (value === void 0 || value === null) {
			if (field.required) errors.push({
				path,
				message: `Missing required field "${key}"`,
				expected: field.type,
				received: "undefined"
			});
			continue;
		}
		validateField(value, field, path, errors);
	}
}
function validateField(value, field, path, errors) {
	if (!matchesType(value, field.type)) {
		errors.push({
			path,
			message: `Expected ${field.type}`,
			expected: field.type,
			received: typeof value
		});
		return;
	}
	if (field.enum && !field.enum.includes(value)) errors.push({
		path,
		message: `Value not in enum`,
		expected: `one of: ${field.enum.join(", ")}`,
		received: String(value)
	});
	if (field.type === "array" && Array.isArray(value) && field.items) {
		if (field.maxItems !== void 0 && value.length > field.maxItems) errors.push({
			path,
			message: `Array exceeds maxItems (${field.maxItems})`,
			expected: `<= ${field.maxItems}`,
			received: String(value.length)
		});
		if (field.minItems !== void 0 && value.length < field.minItems) errors.push({
			path,
			message: `Array below minItems (${field.minItems})`,
			expected: `>= ${field.minItems}`,
			received: String(value.length)
		});
		for (let i = 0; i < value.length; i++) validateField(value[i], field.items, `${path}[${i}]`, errors);
	}
	if (field.type === "object" && field.properties) validateObject(value, field.properties, path, errors);
}
function matchesType(value, type) {
	switch (type) {
		case "string": return typeof value === "string";
		case "number": return typeof value === "number";
		case "integer": return typeof value === "number" && Number.isInteger(value);
		case "boolean": return typeof value === "boolean";
		case "array": return Array.isArray(value);
		case "object": return typeof value === "object" && value !== null && !Array.isArray(value);
		default: return true;
	}
}
//#endregion
//#region src/parse/coerce.ts
function coerceValue(value, expectedType) {
	if (value === null || value === void 0) return {
		value,
		coerced: false
	};
	switch (expectedType) {
		case "number":
		case "integer":
			if (typeof value === "number") return {
				value,
				coerced: false
			};
			if (typeof value === "string") {
				const num = Number(value);
				if (!Number.isNaN(num)) {
					if (expectedType === "integer") return {
						value: Math.round(num),
						coerced: true
					};
					return {
						value: num,
						coerced: true
					};
				}
			}
			return {
				value,
				coerced: false
			};
		case "string":
			if (typeof value === "string") return {
				value,
				coerced: false
			};
			return {
				value: String(value),
				coerced: true
			};
		case "boolean":
			if (typeof value === "boolean") return {
				value,
				coerced: false
			};
			if (value === "true" || value === 1) return {
				value: true,
				coerced: true
			};
			if (value === "false" || value === 0) return {
				value: false,
				coerced: true
			};
			return {
				value,
				coerced: false
			};
		default: return {
			value,
			coerced: false
		};
	}
}
function coerceObject(data, definition) {
	const result = { ...data };
	for (const [key, field] of Object.entries(definition)) if (key in result) {
		const { value } = coerceValue(result[key], field.type);
		result[key] = value;
	}
	return result;
}
//#endregion
//#region src/parse/modes.ts
function applyMode(raw, schema, mode) {
	switch (mode) {
		case "strict": return strictParse(raw, schema);
		case "coerce": return coerceParse(raw, schema);
		case "partial": return partialParse(raw, schema);
		case "correct": return strictParse(raw, schema);
	}
}
function strictParse(raw, schema) {
	const result = validate(raw, schema);
	if (result.valid) return {
		ok: true,
		data: raw
	};
	return {
		ok: false,
		errors: result.errors
	};
}
function coerceParse(raw, schema) {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {
		ok: false,
		errors: [{
			path: "$",
			message: "Expected object",
			expected: "object",
			received: typeof raw
		}]
	};
	const coerced = coerceObject(raw, schema.definition);
	const result = validate(coerced, schema);
	if (result.valid) return {
		ok: true,
		data: coerced
	};
	return {
		ok: false,
		errors: result.errors,
		data: coerced
	};
}
function partialParse(raw, schema) {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {
		ok: false,
		errors: [{
			path: "$",
			message: "Expected object",
			expected: "object",
			received: typeof raw
		}],
		partial: true
	};
	const errors = [];
	const obj = raw;
	const missing = [];
	for (const [key, field] of Object.entries(schema.definition)) {
		if (obj[key] === void 0 && field.required) {
			missing.push(key);
			continue;
		}
		if (obj[key] !== void 0) {
			const singleSchema = KodaSchema.define({ [key]: field });
			const result = validate({ [key]: obj[key] }, singleSchema);
			errors.push(...result.errors);
		}
	}
	const hasMissing = missing.length > 0;
	return {
		ok: errors.length === 0,
		data: raw,
		errors: errors.length > 0 ? errors : void 0,
		partial: hasMissing
	};
}
//#endregion
//#region src/parse/retry.ts
async function parseWithRetry(input, schema, options) {
	let parsed;
	try {
		parsed = JSON.parse(input);
	} catch {
		const jsonMatch = input.match(/\{[\s\S]*\}/);
		if (jsonMatch) try {
			parsed = JSON.parse(jsonMatch[0]);
		} catch {
			parsed = null;
		}
	}
	let result = applyMode(parsed, schema, "strict");
	if (result.ok) return result;
	for (let i = 0; i < options.maxRetries; i++) {
		const prompt = buildRetryPrompt(input, result, schema, options);
		const response = await options.llm.complete(prompt);
		try {
			parsed = JSON.parse(response);
		} catch {
			const jsonMatch = response.match(/\{[\s\S]*\}/);
			if (jsonMatch) try {
				parsed = JSON.parse(jsonMatch[0]);
			} catch {
				continue;
			}
			else continue;
		}
		result = applyMode(parsed, schema, "strict");
		if (result.ok) return result;
	}
	return result;
}
function buildRetryPrompt(originalInput, lastResult, schema, options) {
	const jsonSchema = KodaSchema.toJsonSchema(schema);
	if (options.strategy === "regenerate") return `Please provide a valid JSON response matching this schema:\n${JSON.stringify(jsonSchema, null, 2)}\n\nOriginal request context:\n${originalInput}`;
	let prompt = `Your previous response had validation errors. Please fix them.\n\nExpected schema:\n${JSON.stringify(jsonSchema, null, 2)}\n`;
	if (options.includeErrors && lastResult.errors) prompt += `\nErrors found:\n${lastResult.errors.map((e) => `- ${e.path}: ${e.message}`).join("\n")}\n`;
	prompt += `\nPlease respond with ONLY a valid JSON object.`;
	return prompt;
}
//#endregion
//#region src/index.ts
function encode(input, options) {
	return encodeToKoda(input, options);
}
function encodeLines(input, options) {
	return encodeToKodaLines(input, options);
}
function decode(input, options) {
	return decodeKoda(input, options).value;
}
function decodeWithDirectives(input, options) {
	return decodeKoda(input, options);
}
//#endregion
export { DEFAULT_DELIMITER, DELIMITERS, KodaSchema, KodaTemplate, decode, decodeWithDirectives, encode, encodeLines, applyMode as kodaParse, parseWithRetry as kodaParseWithRetry };
