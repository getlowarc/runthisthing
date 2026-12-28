// The form for writing a post. askPost opens it
import { useState } from "react";
import { api } from "../account/account.ts";
import { Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { Icon } from "../editor/Icon.tsx";
import * as icons from "../icons.ts";
import { mount } from "../mount.ts";
import { pickPrograms } from "../pick.ts";
import { popup } from "../popup.ts";

type Props = { user: string; nick?: string; programs: CardInfo[]; teams?: string[]; as?: string; start?: string; onSend: (text: string, program?: CardInfo, team?: string) => Promise<string> };

/** The teams you can post as */
export const postTeams = async (): Promise<string[]> => ((await api("/teams")).data?.teams ?? []).filter((t: any) => t.role !== "member").map((t: any) => t.name);

/** The post's program, with buttons to add one, change it or take it off */
export const PickProgram = ({ programs, program, onPick }: { programs: CardInfo[]; program?: CardInfo; onPick: (url: string) => void }) => {
  const choose = () => pickPrograms({ title: program ? "Change Program" : "Add a Program", word: program ? "Change" : "Add", programs, one: true, now: program?.id, save: async ([id]) => onPick(programs.find(p => p.id === id)!.url) });
  return (
    <div className="picked">
      <span className={program ? "cut" : "cut quiet"}>{program?.name ?? "No program selected"}</span>
      <button type="button" className="btn btn-second" aria-haspopup="dialog" onClick={choose}><span><Icon svg={program ? icons.pencil : icons.plus} />{program ? "Change" : "Add Program"}</span></button>
      {program && <button type="button" className="btn btn-second" onClick={e => { (e.currentTarget.previousElementSibling as HTMLElement).focus(); onPick(""); }}><span><Icon svg={icons.x} />Remove</span></button>}
    </div>
  );
};

let draft = { by: "", text: "" }; // so closing it by accident doesn't lose what you wrote

function PostForm({ user, nick, programs, teams = [], as = "", start = "", onSend, onClose }: Props & { onClose: () => void }) {
  const [url, setUrl] = useState(start);
  const [team, setTeam] = useState(as);
  const program = programs.find(p => p.url === url);
  return (
    <div className="post-form">
      <h2>{as ? `Post as ${as}` : "New Post"}</h2>
      {teams.length > 0 && <label>Post as <select value={team} onChange={e => setTeam(e.target.value)}>
        <option value="">{nick || user}</option>
        {teams.map(t => <option key={t}>{t}</option>)}
      </select></label>}
      {program && <div className="post-pic"><Picture img={program.img} type={program.type} kind="post-thumb" /></div>}
      {programs.length > 0 && <PickProgram programs={programs} program={program} onPick={setUrl} />}
      <CommentBox label="Write a post" button="Post" start={draft.by === user ? draft.text : ""} onCancel={onClose} onSend={text => onSend(text, program, team || undefined)} />
    </div>
  );
}

/** start is the address of the program to begin with. as is for only posting as that team. Gives back true once it's posted */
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
  if (matchMedia("(pointer: fine)").matches) input.focus(); // on phones the keyboard waits for a tap
  const sent = await done;
  draft = { by: form.user, text: sent ? "" : input.value };
  setTimeout(() => root.unmount(), 300); // once it's done sliding away
  return sent;
}
