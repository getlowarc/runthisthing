// The form for writing a post. News has it, and other pages can open it with askPost
import { useRef, useState } from "react";
import { api } from "../account/account.ts";
import { Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { showModal } from "../comments/parts.tsx";
import { mount } from "../mount.ts";
import { onLeave } from "../visit.ts";

export type Writer = { user: string; nick?: string; programs: CardInfo[]; teams?: string[] };
type Props = Writer & { start?: string; onSend: (text: string, program?: CardInfo, team?: string) => Promise<string>; onClose: () => void };

/** The teams you can post as */
export const postTeams = async (): Promise<string[]> => ((await api("/teams")).data?.teams ?? []).filter((t: any) => t.role !== "member").map((t: any) => t.name);

export const PickProgram = ({ programs, url, onPick }: { programs: CardInfo[]; url: string; onPick: (url: string) => void }) => (
  <label>Program <select value={url} onChange={e => onPick(e.target.value)}>
    <option value="">None</option>
    {programs.map(p => <option key={p.url} value={p.url}>{p.name}</option>)}
  </select></label>
);

let draft = { by: "", text: "" }; // so closing it by accident doesn't lose what you wrote

export function PostForm({ user, nick, programs, teams = [], start = "", onSend, onClose }: Props) {
  const [url, setUrl] = useState(start);
  const [team, setTeam] = useState("");
  const box = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const program = programs.find(p => p.url === url);
  const close = () => {
    draft = { by: user, text: sent.current ? "" : box.current!.querySelector("textarea")!.value };
    onClose();
  };
  return (
    <dialog className="ask post-form" ref={d => { box.current = d; showModal(d); }} aria-labelledby="post-form" onClose={close}>
      <h2 id="post-form">New post</h2>
      {(programs.length > 0 || teams.length > 0) && <div className="post-picks">
        {programs.length > 0 && <PickProgram programs={programs} url={url} onPick={setUrl} />}
        {teams.length > 0 && <label>Post as <select value={team} onChange={e => setTeam(e.target.value)}>
          <option value="">{nick || user}</option>
          {teams.map(t => <option key={t}>{t}</option>)}
        </select></label>}
      </div>}
      {program && <div className="post-pic"><Picture img={program.img} type={program.type} kind="post-thumb" /></div>}
      <CommentBox label="Write a post" button="Post" start={draft.by === user ? draft.text : ""} onCancel={() => box.current!.close()} onSend={async text => {
        const problem = await onSend(text, program, team || undefined);
        if (!problem) { sent.current = true; box.current?.close(); }
        return problem;
      }} />
    </dialog>
  );
}

/** For pages that aren't React. start is the address of the program to begin with */
export function askPost(writer: Writer, start: string, onSent: () => void) {
  const box = document.body.appendChild(document.createElement("div"));
  let sent = false;
  const root = mount(box, <PostForm {...writer} start={start} onClose={() => { root.unmount(); box.remove(); if (sent) onSent(); }} onSend={async (text, program, team) => {
    const { error } = await api("/posts", { text, program: program?.id, team });
    sent = !error;
    return error;
  }} />);
  onLeave(() => box.remove());
}
