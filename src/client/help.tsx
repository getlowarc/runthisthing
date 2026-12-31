// Help Requests: everyone's questions about their programs and the lessons
import { lessonAt } from "../address.ts";
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { fillTypes } from "./cards.ts";
import { Activity } from "./comments/parts.tsx";
import { courses, lessonName } from "./courses.ts";
import { Icon } from "./editor/Icon.tsx";
import * as icons from "./icons.ts";
import { mount } from "./mount.ts";
import { $, getMe, picks } from "./page.ts";
import { send } from "./send.ts";
import { tell } from "./tell.ts";
import { onLeave } from "./visit.ts";

type Request = { id: number; text: string; created: number; program?: string; lesson?: string; by: string; byNick?: string; byEffect?: string; img?: string; programName?: string; programImg?: string; type?: string; replies: number };

const find = (solved = false, type = "", page = 0) => api(`/help-requests?${new URLSearchParams({ solved: solved ? "1" : "", type, page: String(page), courses: type && courses.filter(c => c.type === type).map(c => c.id).join() })}`);

const One = ({ id, text, created, program, lesson, programName, programImg, type, replies, ...who }: Request) => {
  const at = (lesson ? lessonAt(lesson) : `/program/${program}/discussion`) + "#comment-" + id;
  return (
    <Activity {...who} did="asked for help on" at={new Date(created)} text={text}
      {...lesson ? { where: { name: lessonName(lesson), url: lessonAt(lesson) } } : { program: { name: programName!, img: programImg ?? "", type, url: "/program/" + program } }}>
      <div className="program-do"><a className="btn btn-second" href={at}><span><Icon svg={icons.comment} />{replies ? `${replies} ${replies === 1 ? "Reply" : "Replies"}` : "Reply"}</span></a></div>
    </Activity>
  );
};

export default async (swap: Swap) => {
  const [me, first] = await Promise.all([getMe(), find()]);
  swap(me);
  const type = $("type") as HTMLSelectElement;
  fillTypes(type);
  const root = mount($("feed"), null);
  let all: Request[] = [], page = 0, solved = false, latest: object | undefined;
  onLeave(() => { latest = undefined; });
  const show = ({ data, error }: typeof first) => {
    if (tell(error)) return;
    const had = new Set(page ? all.map(r => r.id) : []); // the list can move while you read it
    all = [...page ? all : [], ...data.requests.filter((r: Request) => !had.has(r.id))];
    root.render(
      <div className="discussion feed">
        {!all.length && <p className="none">No help requests yet.</p>}
        {all.map(r => <One key={r.id} {...r} />)}
        {data.more && <button className="btn btn-second show-more can-load" onClick={e => send(e.currentTarget, () => load(page + 1))}><span>Show More</span></button>}
      </div>);
  };
  const load = async (to = 0) => {
    const mine = latest = {}, got = await find(solved, type.value, to);
    if (latest !== mine) return; // you picked something else since, or left
    if (!got.error) page = to;
    show(got);
  };
  type.onchange = () => load();
  picks($("sort"), "Show", ["Open", "Solved"], "Open", word => { solved = word === "Solved"; return load(); });
  show(first);
};
