/** Prints JSON with long parts cut to "…", because a full answer can run to thousands of lines. */
export function outline(value: unknown, indent = ""): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.some((item) => typeof item === "object" && item)) return JSON.stringify(value).replaceAll(",", ", ");
    const more = value.length > 1 ? `,\n${inner}… ${value.length - 1} more` : "";
    return `[\n${inner}${outline(value[0], inner)}${more}\n${indent}]`;
  }
  if (typeof value !== "object" || !value) return JSON.stringify(value);
  const lines = Object.entries(value).map(([key, item]) =>
    `${inner}${JSON.stringify(key)}: ${key === "boxScore" && item ? "{ … }" : outline(item, inner)}`);
  return lines.length ? `{\n${lines.join(",\n")}\n${indent}}` : "{}";
}
