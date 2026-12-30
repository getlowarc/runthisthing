// The form for writing a post. askPost opens it
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../account/account.ts";
import { Picture, type CardInfo } from "../Card.tsx";
import { CommentBox } from "../comments/CommentBox.tsx";
import { mount } from "../mount.ts";
import { talksAt } from "../page.ts";
import { pickRow } from "../pick.ts";
import { popup } from "../popup.ts";
import { tell } from "../tell.ts";

type Props = { user: string; nick?: string; programs: CardInfo[]; teams?: string[]; as?: string; start?: string; onSend: (text: string, program?: CardInfo, team?: string) => Promise<string> };

/** Official posts are from this. No person or team can have the name */
export const site = "RunThisThing";

/** The teams you can post as */
export const postTeams = async (): Promise<string[]> => ((await api("/teams")).data?.teams ?? []).filter((t: any) => t.role !== "member").map((t: any) => t.name);

/** The programs a team's posts can have */
export const teamPrograms = async (team: string): Promise<CardInfo[]> => {
  const { data, error } = await api("/teams/" + encodeURIComponent(team));
  tell(error);
  return (data?.programs ?? []).map((p: any) => ({ ...p, url: "/program/" + p.id }));
};

/** The post's program, with buttons to add one, change it or take it off */
export const PickProgram = ({ programs, program, onPick }: { programs: CardInfo[]; program?: CardInfo; onPick: (url: string) => void }) => {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => pickRow(row.current!, { word: "Program", programs, now: program, onPick: p => onPick(p?.url ?? "") }), []);
  return <div className="picked" ref={row} />;
};

let draft = { by: "", text: "" }; // so closing it by accident doesn't lose what you wrote

function PostForm({ user, nick, programs: own, teams = [], as = "", start = "", onSend, onClose }: Props & { onClose: () => void }) {
  const [url, setUrl] = useState(start);
  const [team, setTeam] = useState(as);
  const [theirs, setTheirs] = useState<{ team: string; programs: CardInfo[] }>();
  const programs = as || !team || team === site ? own : theirs?.team === team ? theirs.programs : [];
  const program = programs.find(p => p.url === url);
  const pickTeam = (team: string) => {
    setTeam(team);
    if (team && team !== site) void teamPrograms(team).then(programs => setTheirs({ team, programs }));
  };
  return (
    <div className="post-form">
      <h2>{as ? `Post as ${as}` : "New Post"}</h2>
      {teams.length > 0 && <label>Post as <select value={team} onChange={e => pickTeam(e.target.value)}>
        <option value="">{nick || user}</option>
        {teams.map(t => <option key={t}>{t}</option>)}
      </select></label>}
      {program && <div className="post-pic"><Picture img={program.img} type={program.type} kind="post-thumb" /></div>}
      {programs.length > 0 && <PickProgram key={team} programs={programs} program={program} onPick={setUrl} />}
      <CommentBox label="Write a post" button="Post" start={draft.by === user ? draft.text : ""} onCancel={onClose} onSend={text => onSend(text, program, team || undefined)} />
    </div>
  );
}

/** start is the address of the program to begin with. as is for only posting as that team. Gives back true once it's posted */
export async function askPost({ onSend, ...form }: Props) {
  if (talksAt()) return void tell(`You can post after ${talksAt()}.`);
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
