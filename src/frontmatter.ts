import { isAlias, isMap, isNode, isScalar, parseDocument, visit } from "yaml";
import { table, type Table } from "./parse.js";
import { limits, start } from "./ir.js";

export function frontmatter(text: string) {
  const opening = /^---[ \t]*\r?\n/.exec(text);
  if (!opening) {
    const data: Table = {};
    return { data, bodyBytes: Buffer.byteLength(text), point: () => start };
  }
  const after = text.slice(opening[0].length);
  const end = /^---[ \t]*(?:\r?\n|$)/m.exec(after);
  if (!end || end.index > 16384) return;
  const raw = after.slice(0, end.index);
  if (Buffer.byteLength(raw) > 16384 || raw.split("\n").length > 256 ||
      (raw.match(/[[{]/g)?.length ?? 0) > limits.parseDepth) return;
  try {
    const doc = parseDocument(raw, { schema: "core", resolveKnownTags: false, prettyErrors: false, logLevel: "silent" });
    if (doc.errors.length || doc.warnings.length) return;
    let rejected = false;
    visit(doc, (_key, node, path) => {
      if (path.length > limits.parseDepth || isAlias(node) || (isNode(node) && (node.anchor || node.tag))) {
        rejected = true;
        return visit.BREAK;
      }
    });
    if (rejected) return;
    const data: unknown = doc.toJS({ maxAliasCount: 0 });
    if (table(data)) {
      const positions = new Map<string, number>();
      if (isMap(doc.contents)) for (const { key } of doc.contents.items) {
        if (isScalar(key) && typeof key.value === "string" && key.range) positions.set(key.value, key.range[0]);
      }
      const point = (key: string) => {
        const offset = positions.get(key);
        if (offset === undefined) return start;
        const before = raw.slice(0, offset);
        return { line: before.split("\n").length + 1, column: offset - before.lastIndexOf("\n") };
      };
      return { data, point, bodyBytes: Buffer.byteLength(after.slice(end.index + end[0].length)) };
    }
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
  }
}
