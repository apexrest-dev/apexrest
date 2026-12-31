import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);

// packages/core/src/apexlang-writer.ts
var indent = (value, depth = 4) => value.split("\n").map((line) => line ? " ".repeat(depth) + line : line).join("\n");
var group = (name, value) => `${name} {
${indent(value)}
}`;
var node = (kind, id, value) => `${kind} ${id} (
${indent(Array.isArray(value) ? value.filter(Boolean).join("\n") : value)}
)
`;
var fence = (language, value) => `
${indent("```" + language + "\n" + value + "\n```")}`;
var appearance = (template) => group("appearance", `template: @/${template}
templateOptions: #DEFAULT#`);
function reportDataType(release, type) {
  if (release === "26.1")
    return { varchar2: "STRING", number: "NUMBER", date: "DATE", timestamp: "TIMESTAMP" }[type];
  return type === "timestamp" ? "date" : type;
}
var refreshAction = (key, region, sequence) => node("action", key, [
  "action: refresh",
  group("affectedElements", `selectionType: region
region: @${region}`),
  group("execution", `sequence: ${sequence}
fireOnInit: false`)
]);

export {
  indent,
  group,
  node,
  fence,
  appearance,
  reportDataType,
  refreshAction
};
