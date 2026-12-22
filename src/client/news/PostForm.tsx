// The form for writing a post. askPost opens it
import { useState } from "react";
import { api } from "../account/account.ts";
import { Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { mount } from "../mount.ts";
import { popup } from "../popup.ts";

type Props = { user: string; nick?: string; programs: CardInfo[]; teams?: string[]; start?: string; onSend: (text: string, program?: CardInfo, team?: string) => Promise<string> };

/** The teams you can post as */
export const postTeams = async (): Promise<string[]> => ((await api("/teams")).data?.teams ?? []).filter((t: any) => t.role !== "member").map((t: any) => t.name);

export const PickProgram = ({ programs, url, onPick }: { programs: CardInfo[]; url: string; onPick: (url: string) => void }) => (
  <label>Program <select value={url} onChange={e => onPick(e.target.value)}>
    <option value="">None</option>
    {programs.map(p => <option key={p.url} value={p.url}>{p.name}</option>)}
  </select></label>
);

let draft = { by: "", text: "" }; // so closing it by accident doesn't lose what you wrote

function PostForm({ user, nick, programs, teams = [], start = "", onSend, onClose }: Props & { onClose: () => void }) {
  const [url, setUrl] = useState(start);
  const [team, setTeam] = useState("");
  const program = programs.find(p => p.url === url);
  return (
    <div className="post-form">
      <h2>New post</h2>
      {(programs.length > 0 || teams.length > 0) && <div className="post-picks">
        {programs.length > 0 && <PickProgram programs={programs} url={url} onPick={setUrl} />}
        {teams.length > 0 && <label>Post as <select value={team} onChange={e => setTeam(e.target.value)}>
          <option value="">{nick || user}</option>
          {teams.map(t => <option key={t}>{t}</option>)}
        </select></label>}
      </div>}
      {program && <div className="post-pic"><Picture img={program.img} type={program.type} kind="post-thumb" /></div>}
      <CommentBox label="Write a post" button="Post" start={draft.by === user ? draft.text : ""} onCancel={onClose} onSend={text => onSend(text, program, team || undefined)} />
    </div>
  );
}

/** start is the address of the program to begin with. Gives back true once it's posted */
export async function askPost({ onSend, ...form }: Props) {
  let box!: HTMLDialogElement, root!: ReturnType<typeof mount>;
  const done = popup(made => {
    box = made;
    root = mount(box, <PostForm {...form} onClose={() => box.close()} onSend={async (...post) => {
      const problem = await onSend(...post);
      if (!problem) box.close("yes");
      return problem;
    }} />);
  }, true);
  const input = box.querySelector("textarea")!;
  input.focus();
  const sent = await done;
  draft = { by: form.user, text: sent ? "" : input.value };
  root.unmount();
  return sent;
}
