// Where you write a comment, with a drag handle to resize it and panels for formatting help and a preview
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { send } from "../send.ts";
import { format } from "./format.ts";

const longest = 2000;
const touch = matchMedia("(pointer: coarse)");
let pressed = false;
addEventListener("mousedown", () => { pressed = true; }, true);
addEventListener("mouseup", () => { pressed = false; }, true);

// what goes before, an example, what goes after
const ways: [string, string, string][] = [
  ["**", "bold", "**"],
  ["*", "italic", "*"],
  ["~~", "crossed out", "~~"],
  ["||", "spoiler", "||"],
  ["`", "code", "`"],
  ["```js\n", "let score = 0;", "\n```"],
  ["> ", "quote", ""],
  ["- ", "list", ""],
  ["# ", "heading", ""],
  ["@", "name", ""],
];

type Props = { label: string; button: string; start?: string; side?: ReactNode; tools?: ReactNode; above?: ReactNode; onSend: (text: string) => void | Promise<string>; onCancel?: () => void };

export function CommentBox({ label, button, start = "", side, tools, above, onSend, onCancel }: Props) {
  const [text, setText] = useState(start);
  const [used, setUsed] = useState(!!onCancel);
  const [panel, setPanel] = useState<"Format" | "Preview">();
  const [sending, setSending] = useState(false);
  const [height, setHeight] = useState<number>();
  const input = useRef<HTMLTextAreaElement>(null), main = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; height: number }>(undefined);
  const left = longest - text.length;
  const ready = !!text.trim() && left >= 0 && !sending;

  useEffect(() => {
    if (!onCancel) return;
    input.current!.focus();
    input.current!.setSelectionRange(start.length, start.length);
  }, []);

  const close = () => {
    if (onCancel) return;
    setUsed(false);
    setHeight(undefined);
  };

  const onLeave = (e: FocusEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    if (text || panel || form.contains(e.relatedTarget)) return;
    if (!pressed) return close();
    // closing moves the page, so wait or the click misses what's below
    addEventListener("mouseup", () => setTimeout(() => { if (!form.contains(document.activeElement)) close(); }), { once: true });
  };

  const post = async () => {
    if (!ready) return;
    setSending(true);
    const done = await send(main.current!, async () => ({ error: await onSend(text.trim()) || "" }));
    setSending(false);
    if (!done) return;
    setText("");
    setPanel(undefined);
    if (document.activeElement !== input.current) close();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") onCancel?.();
    if (e.key !== "Enter" || e.shiftKey || touch.matches || e.nativeEvent.isComposing) return;
    // like Discord, Enter makes a new line inside a code block
    if (text.slice(0, e.currentTarget.selectionStart).split("```").length % 2 === 0) return;
    e.preventDefault();
    void post();
  };

  const add = ([before, example, after]: [string, string, string]) => {
    const t = input.current!;
    const from = t.selectionStart;
    const picked = text.slice(from, t.selectionEnd) || example;
    const start = (/^(```|[>#-])/.test(before) && from && text[from - 1] !== "\n" ? "\n" : "") + before;
    t.focus();
    document.execCommand("insertText", false, start + picked + after); // old, but the only way that keeps undo working
    t.setSelectionRange(from + start.length, from + start.length + picked.length);
  };

  const resize = (to: number) => setHeight(Math.round(Math.max(42, Math.min(to, innerHeight * .7))));
  const size = () => input.current!.offsetHeight;

  return (
    <form
      className="comment-box" onSubmit={e => { e.preventDefault(); void post(); }}
      onBlur={onLeave}
    >
      <div className="box-row">
        <div className="box-input">
          <textarea
            ref={input} value={text} rows={1} readOnly={sending} placeholder={label} aria-label={label} style={height ? { height, maxHeight: "none" } : undefined}
            onChange={e => setText(e.target.value)} onKeyDown={onKey} onFocus={() => setUsed(true)}
          />
          {used && (
            <div
              className="grip" role="separator" tabIndex={0} aria-orientation="horizontal" aria-label="Resize the box" title="Drag to resize"
              onKeyDown={e => { const way = { ArrowUp: -20, ArrowDown: 20 }[e.key]; if (way) { e.preventDefault(); resize(size() + way); } }}
              onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, height: size() }; }}
              onPointerMove={e => drag.current && resize(drag.current.height + e.clientY - drag.current.y)}
              onLostPointerCapture={() => drag.current = undefined}
            />
          )}
        </div>
        {!used && side}
      </div>
      {used && <>
        <div className="box-do" onMouseDown={e => { if ((e.target as HTMLElement).closest("button")) e.preventDefault(); /* keeps you in the box */ }}>
          {(["Format", "Preview"] as const).map(p => (
            <button key={p} type="button" className="btn" aria-label={p} title={p} aria-expanded={p === panel} onClick={() => setPanel(p === panel ? undefined : p)}>
              <span><Icon svg={p === "Format" ? icons.markdown : icons.eye} /><span className="word">{p}</span></span>
            </button>
          ))}
          {tools}
          <span className={left < 0 ? "is-error" : "quiet"} role="status">{left < 200 && `${left} left`}</span>
          {onCancel && <button type="button" className="btn" onClick={onCancel}><span>Cancel</span></button>}
          <button ref={main} className="btn btn-main can-load" disabled={!ready}><span>{button}</span></button>
        </div>
        {panel === "Format" && (
          <div className="box-panel ways">
            {ways.map(way => (
              <button key={way[0]} type="button" className="btn" title={"Add " + way[1]} onClick={() => add(way)}>
                <code>{way.join("")}</code>
                <span className="doc" inert dangerouslySetInnerHTML={{ __html: format(way.join("")) }} />
              </button>
            ))}
          </div>
        )}
        {panel === "Preview" && (
          <div className="box-panel">
            {above}
            {text.trim() ? <div className="doc" dangerouslySetInnerHTML={{ __html: format(text) }} /> : <p className="none">Nothing to preview.</p>}
          </div>
        )}
      </>}
    </form>
  );
}
