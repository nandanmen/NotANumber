import type { Node as EstreeNode, Expression } from "estree";
import type { Root } from "hast";
import { type Components, toJsxRuntime } from "hast-util-to-jsx-runtime";
import {
  type ComponentType,
  Fragment,
  type ReactNode,
  createElement,
} from "react";
import { jsx, jsxs } from "react/jsx-runtime";

// biome-ignore lint/suspicious/noExplicitAny: components take any props
export type MdxComponents = Record<string, ComponentType<any> | string>;

/**
 * Renders MDX that was parsed on the server by `mdxToHast`.
 *
 * Stored content is data, so it is never run as JavaScript. Prop expressions
 * like `figure={<CaesarCipher />}` or `paragraphs={["a", "b"]}` are read by a
 * small interpreter that knows literals, arrays, objects, template strings
 * and JSX, and can only refer to the components it's given.
 */
export function renderMdx(tree: Root, components: MdxComponents): ReactNode {
  return toJsxRuntime(tree, {
    Fragment,
    jsx,
    jsxs,
    components: components as Partial<Components>,
    elementAttributeNameCase: "react",
    stylePropertyNameCase: "dom",
    createEvaluater: () => ({
      evaluateExpression: (expression) => evaluate(expression, components),
      evaluateProgram: () => {
        throw new Error("Imports and exports aren't supported in stored MDX.");
      },
    }),
  });
}

function evaluate(node: EstreeNode, components: MdxComponents): unknown {
  switch (node.type) {
    case "Literal":
      if ("regex" in node && node.regex)
        throw unsupported("regular expressions");
      return node.value;
    case "TemplateLiteral":
      return node.quasis
        .map((quasi, i) => {
          const expression = node.expressions[i];
          return (
            (quasi.value.cooked ?? quasi.value.raw) +
            (expression ? String(evaluate(expression, components)) : "")
          );
        })
        .join("");
    case "ArrayExpression":
      return node.elements.flatMap((element) => {
        if (!element) return [undefined];
        if (element.type === "SpreadElement") {
          return evaluate(element.argument, components) as unknown[];
        }
        return [evaluate(element, components)];
      });
    case "ObjectExpression": {
      const result: Record<string, unknown> = {};
      for (const property of node.properties) {
        if (property.type === "SpreadElement") {
          Object.assign(result, evaluate(property.argument, components));
          continue;
        }
        const key = property.computed
          ? String(evaluate(property.key, components))
          : property.key.type === "Identifier"
            ? property.key.name
            : String((property.key as { value: unknown }).value);
        result[key] = evaluate(property.value, components);
      }
      return result;
    }
    case "UnaryExpression": {
      const argument = evaluate(node.argument, components);
      if (node.operator === "-") return -(argument as number);
      if (node.operator === "+") return +(argument as number);
      if (node.operator === "!") return !argument;
      throw unsupported(`the ${node.operator} operator`);
    }
    case "Identifier":
      if (node.name === "undefined") return undefined;
      if (Object.hasOwn(components, node.name)) return components[node.name];
      throw new Error(`Unknown name in MDX: ${node.name}`);
    case "MemberExpression": {
      const object = evaluate(node.object, components) as Record<
        string,
        unknown
      >;
      const key = node.computed
        ? String(evaluate(node.property as Expression, components))
        : (node.property as { name: string }).name;
      return object?.[key];
    }
    default:
      return evaluateJsx(node, components);
  }
}

// estree's types don't include JSX, so these are spelled out here.
type JsxName =
  | { type: "JSXIdentifier"; name: string }
  | {
      type: "JSXMemberExpression";
      object: JsxName;
      property: { name: string };
    };
type JsxAttribute =
  | { type: "JSXAttribute"; name: { name: string }; value: JsxNode | null }
  | { type: "JSXSpreadAttribute"; argument: EstreeNode };
type JsxNode =
  | {
      type: "JSXElement";
      openingElement: { name: JsxName; attributes: JsxAttribute[] };
      children: JsxNode[];
    }
  | { type: "JSXFragment"; children: JsxNode[] }
  | { type: "JSXText"; value: string }
  | { type: "JSXExpressionContainer"; expression: EstreeNode }
  | { type: "JSXEmptyExpression" }
  | EstreeNode;

function evaluateJsx(input: unknown, components: MdxComponents): unknown {
  const node = input as JsxNode;
  switch (node.type) {
    case "JSXElement": {
      const type = jsxType(node.openingElement.name as JsxName, components);
      const props: Record<string, unknown> = {};
      for (const attribute of node.openingElement
        .attributes as JsxAttribute[]) {
        if (attribute.type === "JSXSpreadAttribute") {
          Object.assign(props, evaluate(attribute.argument, components));
          continue;
        }
        props[attribute.name.name] =
          attribute.value === null
            ? true
            : evaluate(attribute.value as EstreeNode, components);
      }
      return createElement(
        type as ComponentType,
        props,
        ...(jsxChildren(node.children as JsxNode[], components) as ReactNode[]),
      );
    }
    case "JSXFragment":
      return createElement(
        Fragment,
        null,
        ...(jsxChildren(node.children as JsxNode[], components) as ReactNode[]),
      );
    case "JSXExpressionContainer":
      return evaluate(node.expression, components);
    case "JSXEmptyExpression":
      return undefined;
    case "JSXText":
      return node.value;
    default:
      throw unsupported(`${node.type} expressions`);
  }
}

function jsxType(name: JsxName, components: MdxComponents) {
  if (name.type === "JSXMemberExpression") {
    const object = jsxType(name.object, components) as unknown as Record<
      string,
      unknown
    >;
    return object[name.property.name] as unknown as ComponentType;
  }
  if (/^[a-z]/.test(name.name)) return components[name.name] ?? name.name;
  if (Object.hasOwn(components, name.name)) return components[name.name];
  throw new Error(`Unknown component in MDX: <${name.name}>`);
}

// Follows JSX's whitespace rules: lines are trimmed, and whitespace-only text
// that spans lines is dropped.
function jsxChildren(
  children: JsxNode[],
  components: MdxComponents,
): unknown[] {
  const result: unknown[] = [];
  for (const child of children) {
    if (child.type === "JSXText") {
      const text = child.value
        .split(/\r?\n/)
        .map((line, i, lines) => {
          let out = line.replace(/\t/g, " ");
          if (i > 0) out = out.trimStart();
          if (i < lines.length - 1) out = out.trimEnd();
          return out;
        })
        .filter(Boolean)
        .join(" ");
      if (text) result.push(text);
      continue;
    }
    const value = evaluateJsx(child, components);
    if (value !== undefined) result.push(value);
  }
  return result;
}

function unsupported(what: string) {
  return new Error(`MDX props can't use ${what}.`);
}
