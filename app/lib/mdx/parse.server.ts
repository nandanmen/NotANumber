import type { Root as HastRoot } from "hast";
import type { Root as MdastRoot, RootContent } from "mdast";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";

// MDX node types that remark-rehype should hand through untouched, so the
// renderer can turn them into components (the same list @mdx-js/mdx uses).
const mdxNodeTypes = [
  "mdxFlowExpression",
  "mdxJsxFlowElement",
  "mdxJsxTextElement",
  "mdxTextExpression",
  "mdxjsEsm",
] as const;

const parser = unified().use(remarkParse).use(remarkMdx);
const toHast = unified().use(remarkRehype, { passThrough: [...mdxNodeTypes] });

function parseMdast(source: string): MdastRoot {
  return parser.parse(source) as MdastRoot;
}

/**
 * Parses MDX that's stored as data (not bundled) into a tree the page can
 * render. Nothing in it is ever evaluated as code: see `render.tsx` for how
 * component props are read.
 */
export async function mdxToHast(source: string): Promise<HastRoot> {
  const hast = (await toHast.run(parseMdast(source))) as HastRoot;
  // Positions only matter for error messages; dropping them keeps the tree
  // that's sent to the browser about half the size.
  visit(hast, (node) => {
    // biome-ignore lint/performance/noDelete: the key must be gone, not undefined, to shrink the payload
    delete node.position;
  });
  return hast;
}

export type MdxProblem = { line?: number; message: string };

/**
 * Checks that stored MDX will render: it has to parse, can't import or export
 * anything (components come from the page, not the content), and may only use
 * components the page provides.
 */
export function validateMdx(
  source: string,
  knownComponents: Set<string>,
): MdxProblem[] {
  let tree: MdastRoot;
  try {
    tree = parseMdast(source);
  } catch (error) {
    const e = error as { line?: number; reason?: string; message: string };
    return [{ line: e.line, message: e.reason ?? e.message }];
  }

  const problems: MdxProblem[] = [];
  visit(tree, (node: RootContent | MdastRoot) => {
    const line = node.position?.start.line;
    if (node.type === "mdxjsEsm") {
      problems.push({
        line,
        message:
          "Imports and exports aren't supported. Components are provided by the page.",
      });
    }
    if (
      node.type === "mdxJsxFlowElement" ||
      node.type === "mdxJsxTextElement"
    ) {
      const name = node.name;
      if (name && /^[A-Z]/.test(name) && !knownComponents.has(name)) {
        problems.push({ line, message: `Unknown component <${name}>.` });
      }
      for (const attribute of node.attributes) {
        if (attribute.type === "mdxJsxExpressionAttribute") {
          problems.push({
            line,
            message: `Spread props aren't supported on <${name}>.`,
          });
        }
      }
    }
  });

  // JSX inside prop expressions, like `figure={<CaesarCipher />}`.
  visit(tree, (node: RootContent | MdastRoot) => {
    if (node.type !== "mdxJsxFlowElement" && node.type !== "mdxJsxTextElement")
      return;
    for (const attribute of node.attributes) {
      if (attribute.type !== "mdxJsxAttribute") continue;
      const value = attribute.value;
      if (!value || typeof value === "string") continue;
      const estree = value.data?.estree;
      if (!estree) continue;
      walkEstree(estree, (child) => {
        if (child.type !== "JSXOpeningElement") return;
        const name = (
          child as unknown as { name: { type: string; name?: string } }
        ).name;
        if (
          name.type === "JSXIdentifier" &&
          name.name &&
          /^[A-Z]/.test(name.name)
        ) {
          if (!knownComponents.has(name.name)) {
            problems.push({
              line: node.position?.start.line,
              message: `Unknown component <${name.name}>.`,
            });
          }
        }
      });
    }
  });

  return problems;
}

function walkEstree(node: unknown, fn: (node: { type: string }) => void) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) walkEstree(child, fn);
    return;
  }
  const record = node as Record<string, unknown>;
  if (typeof record.type === "string") fn(record as { type: string });
  for (const [key, value] of Object.entries(record)) {
    if (key === "loc" || key === "range" || key === "position") continue;
    walkEstree(value, fn);
  }
}
