import { type ComponentPropsWithoutRef, type ReactNode, isValidElement } from "react";
import cn from "clsx";
import { getTokens } from "~/components/mdx/code-block";

type PreProps = ComponentPropsWithoutRef<"pre">;

function getCodeBlock(children: ReactNode) {
  const code = isValidElement<{ children?: ReactNode; className?: string }>(children)
    ? children
    : null;
  const source = typeof code?.props.children === "string" ? code.props.children : "";
  const language = code?.props.className?.replace(/^language-/, "") || "text";

  return { language, source };
}

/**
 * Highlights with the shared synchronous highlighter, so code renders already
 * colored on the server instead of waiting on a client-side `shiki` import.
 */
export function CodeBlock({ children, className, ...props }: PreProps) {
  const { language, source } = getCodeBlock(children);
  const lines = getTokens(source.trim(), language);

  return (
    <pre
      className={cn("border text-[0.85em] p-4 bg-white overflow-x-auto", className)}
      {...props}
    >
      <code>
        {lines.map((line, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are static
          <span key={i} className="block">
            {line.length === 0
              ? "\n"
              : line.map((token, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: tokens are static
                  <span key={j} style={{ color: token.color }}>
                    {token.content}
                  </span>
                ))}
          </span>
        ))}
      </code>
    </pre>
  );
}
