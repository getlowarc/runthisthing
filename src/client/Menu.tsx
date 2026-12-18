import { useEffect, useRef, type KeyboardEvent } from "react";

export type Item = [string, () => void];

export function Menu({ x, y, items, onClose }: { x: number; y: number; items: Item[]; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current!;
    b.showPopover(); // Escape and clicking away close it for free
    b.style.left = Math.max(4, Math.min(x, innerWidth - b.offsetWidth - 4)) + "px";
    b.style.top = Math.max(4, Math.min(y, innerHeight - b.offsetHeight - 4)) + "px";
    b.querySelector("button")!.focus();
  }, [x, y]);

  const onKey = (e: KeyboardEvent) => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    const all = [...box.current!.querySelectorAll("button")];
    all.at((all.indexOf(document.activeElement as HTMLButtonElement) + way) % all.length)!.focus();
  };

  return (
    <div className="menu" ref={box} popover="auto" role="menu" onKeyDown={onKey} onToggle={e => e.newState === "closed" && onClose()}>
      {items.map(([label, go]) => <button key={label} className="btn" role="menuitem" onClick={() => { onClose(); go(); }}><span>{label}</span></button>)}
    </div>
  );
}
