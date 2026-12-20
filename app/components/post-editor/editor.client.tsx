import "@mdxeditor/editor/style.css";
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  CodeToggle,
  CreateLink,
  DiffSourceToggleWrapper,
  GenericJsxEditor,
  InsertCodeBlock,
  InsertThematicBreak,
  type JsxComponentDescriptor,
  ListsToggle,
  MDXEditor,
  Separator,
  UndoRedo,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  headingsPlugin,
  insertJsx$,
  jsxPlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  usePublisher,
} from "@mdxeditor/editor";
import { useMemo } from "react";

export type EditorProps = {
  markdown: string;
  components: string[];
  onChange: (markdown: string) => void;
  onSave: () => void;
  /** Classes for the editable area, so it can match the page it sits in. */
  contentClassName?: string;
};

const defaultContentClassName =
  "prose max-w-none font-sans text-base leading-relaxed [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:mt-8 [&_h3]:text-xl [&_h3]:font-medium [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_p]:my-3";

// Props the editor offers when you click a component. Any other prop already
// in the MDX is kept as written.
const knownProps: Record<string, JsxComponentDescriptor["props"]> = {
  Scroller: [{ name: "figure", type: "expression", required: true }],
  EncryptedText: [{ name: "paragraphs", type: "expression", required: true }],
};

// Components that wrap markdown, like Scroller, get a nested rich text editor.
const withChildren = new Set(["Scroller", "Steps", "Toolbar", "Button"]);

function InsertComponent({ components }: { components: string[] }) {
  const insertJsx = usePublisher(insertJsx$);
  return (
    <select
      aria-label="Insert component"
      value=""
      onChange={(event) => {
        const name = event.target.value;
        if (!name) return;
        const props = Object.fromEntries(
          (knownProps[name] ?? []).map((prop) => [
            prop.name,
            prop.type === "expression"
              ? { type: "expression" as const, value: "" }
              : "",
          ]),
        );
        insertJsx({ name, kind: "flow", props } as never);
      }}
      className="text-sm bg-transparent px-1"
    >
      <option value="">Insert component…</option>
      {components.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}

export default function Editor({
  markdown,
  components,
  onChange,
  onSave,
  contentClassName = defaultContentClassName,
}: EditorProps) {
  const plugins = useMemo(() => {
    const jsxComponentDescriptors: JsxComponentDescriptor[] = components.map(
      (name) => ({
        name,
        kind: "flow",
        props: knownProps[name] ?? [],
        hasChildren: withChildren.has(name),
        Editor: GenericJsxEditor,
      }),
    );
    return [
      headingsPlugin(),
      listsPlugin(),
      quotePlugin(),
      thematicBreakPlugin(),
      linkPlugin(),
      linkDialogPlugin(),
      codeBlockPlugin({ defaultCodeBlockLanguage: "" }),
      codeMirrorPlugin({
        codeBlockLanguages: {
          "": "Plain text",
          js: "JavaScript",
          ts: "TypeScript",
          tsx: "TSX",
          html: "HTML",
          css: "CSS",
        },
      }),
      jsxPlugin({ jsxComponentDescriptors }),
      // "Source" shows the raw MDX, and "Diff" compares it with the last save.
      diffSourcePlugin({ viewMode: "rich-text", diffMarkdown: markdown }),
      markdownShortcutPlugin(),
      toolbarPlugin({
        toolbarContents: () => (
          <DiffSourceToggleWrapper>
            <UndoRedo />
            <Separator />
            <BoldItalicUnderlineToggles />
            <CodeToggle />
            <Separator />
            <BlockTypeSelect />
            <ListsToggle />
            <CreateLink />
            <Separator />
            <InsertThematicBreak />
            <InsertCodeBlock />
            <InsertComponent components={components} />
          </DiffSourceToggleWrapper>
        ),
      }),
    ];
  }, [components, markdown]);

  return (
    <div
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "s") {
          event.preventDefault();
          onSave();
        }
      }}
    >
      <MDXEditor
        markdown={markdown}
        plugins={plugins}
        // Keep the post's own markdown style: `---` between Scroller sections,
        // `*emphasis*` and `-` bullets.
        toMarkdownOptions={{ rule: "-", emphasis: "*", bullet: "-" }}
        onChange={(value, initialMarkdownNormalize) => {
          if (!initialMarkdownNormalize) onChange(value);
        }}
        contentEditableClassName={contentClassName}
      />
    </div>
  );
}
