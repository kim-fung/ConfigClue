import { visit } from "jsonc-parser";
import { parse, TomlError } from "smol-toml";
import { limits, start, type Point } from "./ir.js";

export type Table = Record<string, unknown>;
export const table = (value: unknown): value is Table =>
  !!value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
export const filled = (value: unknown): value is string => typeof value === "string" && !!value.trim();
type Problem = { id: "AL1001" | "AL1002" | "AL1003" | "AL1004"; point: Point };
export interface Config {
  data: Table;
  point: (key: string, child?: string | number) => Point;
  sensitive?: Point;
}
const sensitive = /(?:password|secret|api[_-]?key|authorization|access[_-]?token|bearer|^token$)/i;
class Stop extends Error {
  constructor(readonly issue: Problem) { super(); }
}
function json(text: string, positions: Map<string, Point>, children: Map<string, Point>) {
  const stack: Set<string>[] = [];
  let nodes = 0;
  function count() {
    if (++nodes > limits.nodes || stack.length > limits.parseDepth) throw new Stop({ id: "AL1004", point: start });
  }
  function enter() { stack.push(new Set()); count(); }
  function leave() { stack.pop(); }
  visit(text, {
    onObjectBegin: enter, onArrayBegin: enter, onObjectEnd: leave, onArrayEnd: leave,
    onLiteralValue: count,
    onObjectProperty(key, _offset, _length, line, column, path) {
      const point = { line: line + 1, column: column + 1 };
      const keys = stack.at(-1)!;
      if (keys.has(key)) throw new Stop({ id: "AL1003", point });
      keys.add(key);
      if (stack.length === 1 || !positions.has(key)) positions.set(key, point);
      if (stack.length === 2) children.set(`${path()[0]}:${key}`, point);
    },
    onError(_error, _offset, _length, line, column) {
      throw new Stop({ id: "AL1001", point: { line: line + 1, column: column + 1 } });
    }
  }, { disallowComments: true, allowTrailingComma: false });
  return JSON.parse(text) as unknown;
}

// Ignore strings and comments when counting structure. Keep key offsets.
function toml(text: string, positions: Map<string, Point>, children: Map<string, Point>) {
  let quote = "";
  let tokens = 0;
  let depth = 0;
  let line = 0;
  let skillIndex = 0;
  for (const row of text.split("\n")) {
    line++;
    if (!quote && !depth) {
      const trimmed = row.trimStart();
      const point = { line, column: row.length - trimmed.length + 1 };
      const key = /^\[{0,2}\s*["']?([\w-]+)/.exec(trimmed)?.[1];
      if (key && !positions.has(key)) positions.set(key, point);
      const child = /^\[{0,2}\s*(mcp_servers|hooks|skills)\s*\.\s*(?:"([^"\\]*)"|'([^']*)'|([\w-]+))/.exec(trimmed);
      if (child) {
        const name = child[2] ?? child[3] ?? child[4];
        const id = child[1] === "skills" && name === "config" && trimmed.startsWith("[[") ?
          `skills:${skillIndex++}` : `${child[1]}:${name}`;
        if (!children.has(id)) children.set(id, point);
      }
    }
    let dots = 0;
    for (let i = 0; i < row.length; i++) {
      const char = row[i]!;
      if (quote) {
        if (char === "\\" && quote[0] === '"') i++;
        else if (row.startsWith(quote, i)) { i += quote.length - 1; quote = ""; }
      } else if (char === "#") break;
      else if (char === '"' || char === "'") {
        quote = row.startsWith(char.repeat(3), i) ? char.repeat(3) : char;
        i += quote.length - 1;
      } else {
        if ("[{".includes(char)) depth++;
        if ("]}".includes(char)) depth--;
        if (char === ".") dots++;
        if (char === "=" || char === ",") { dots = 0; tokens++; }
        if (depth > limits.parseDepth || dots >= limits.parseDepth || tokens > limits.nodes) {
          throw new Stop({ id: "AL1004", point: { line, column: i + 1 } });
        }
      }
    }
  }
  return parse(text, { maxDepth: limits.parseDepth, unsafeKeyBehaviour: "throw" });
}

export function parseConfig(text: string, format: "toml" | "json"): Config | Problem {
  const positions = new Map<string, Point>();
  const children = new Map<string, Point>();
  const point = (key: string, child?: string | number) =>
    (child === undefined ? undefined : children.get(`${key}:${child}`)) ?? positions.get(key) ?? start;
  try {
    const data = format === "json" ? json(text, positions, children) : toml(text, positions, children);
    if (!table(data)) return { id: "AL1002", point: start };
    const result: Config = { data, point };
    let count = 0;
    function inspect(value: unknown, depth: number) {
      if (++count > limits.nodes || depth > limits.parseDepth) throw new Stop({ id: "AL1004", point: start });
      if (!table(value) && !Array.isArray(value)) return;
      for (const [key, item] of Object.entries(value)) {
        if (!result.sensitive && sensitive.test(key)) result.sensitive = point(key);
        inspect(item, depth + 1);
      }
    }
    inspect(data, 0);
    return result;
  } catch (e) {
    if (e instanceof Stop) return e.issue;
    if (e instanceof TomlError) {
      return { id: e.message.startsWith("Invalid TOML document: trying to redefine") ? "AL1003" : "AL1001",
        point: { line: Math.max(1, e.line), column: Math.max(1, e.column) } };
    }
    if (e instanceof SyntaxError) return { id: "AL1001", point: start };
    if (e instanceof RangeError) return { id: "AL1004", point: start };
    throw e;
  }
}
