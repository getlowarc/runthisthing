// What a project's goals can look at. A project is a lesson that's finished once the program does everything on its list
import { mainKey, mainOf, type Files } from "./client/editor/files.ts";

/** Something the program drew or set, like ["ellipse", 200, 200, 50, 50] */
export type Call = [name: string, ...args: unknown[]];
export type Shape = { kind: string; x: number; y: number; w: number; h: number; fill: string };
/** What a program did so far. Every type has said and code, and PJS has the rest too */
export type Ran = {
  /** Each thing it printed */
  said: string[];
  /** All of its code, without comments */
  code: string;
  calls: Call[];
  shapes: Shape[];
  /** The words on the picture */
  words: string[];
  /** The shapes in each frame of draw, oldest first */
  frames: Shape[][];
  /** What the goal's own code gave back, and what it drew */
  got?: unknown;
  drew: Shape[];
  drewWords: string[];
  /** The same shapes, by frame, when again ran more than one */
  drewFrames: Shape[][];
};
/** What to do, how to tell, and maybe some code to try inside the program, like "add(2, 3)" or "score" */
export type Goal = [words: string, done: (ran: Ran) => boolean, code?: string, optional?: boolean];
/** For anyone who wants to do more. A project is finished without it. These go last */
export const optional = (words: string, done: Goal[1], code?: string): Goal => [words, done, code, true];
export const allDone = (goals: Goal[], met: boolean[]) => goals.every((goal, i) => goal[3] || met[i]);
/** What a PJS program sends the page */
export type Report = { calls: Call[]; tried: { got: unknown; drew: Call[] }[] };

const drawn = ["ellipse", "rect", "triangle", "quad", "arc", "line"], watched = [...drawn, "background", "fill", "noFill", "stroke", "noStroke", "strokeWeight", "text", "textSize", "point", "bezier", "curve", "image", "beginShape", "endShape", "vertex", "bezierVertex", "curveVertex"];
const events = ["draw", "setup", ...["Clicked", "Pressed", "Released", "Moved", "Dragged", "Over", "Out"].map(e => "mouse" + e), ...["Pressed", "Released", "Typed"].map(e => "key" + e)];
const noComments = (text: string) => text.replace(/\/\*[^]*?\*\/|\/\/.*/g, "");
/** Every name the program gives something, in the order they show up */
const namesIn = (code: string) => [...code.matchAll(/(?<![\w$.])([\w$]+)\s*=(?!=)|\bfunction\s+([\w$]+)/g)].map(([, a, b]) => a ?? b!);
/** A goal's code with the names spelled how the program spells them, so eyesize and eye_size work when it asks for eyeSize */
export const theirNames = (goal: string, text: string) => {
  const code = noComments(text), used = new Set(code.match(/[\w$]+/g)), same = (name: string) => name.toLowerCase().replaceAll("_", "");
  const made = new Map(namesIn(code).map(name => [same(name), name]));
  return goal.replace(/(?<![\w$.])[a-z][\w$]{2,}/gi, name => used.has(name) ? name : made.get(same(name)) ?? name);
};
/** The files, with something on the first line of the main one that tells the page what it does. It stays on that line so errors still say the right one */
export const watch = (files: Files, goals: Goal[]): Files => {
  const main = mainOf(files);
  if (!main?.endsWith(".pjs")) return files; // ponytail: the other types can only be checked by what they print and their code
  // counting in a loop isn't one of theirs
  const code = noComments(files.get(main)!), loops = new Set([...code.matchAll(/\bfor\s*\(\s*(?:var|let)?\s*([\w$]+)/g)].map(m => m[1]!)), names = [...new Set(namesIn(code))].filter(name => !loops.has(name) && !events.includes(name));
  // while a goal's code runs, drawing only gets written down, so nothing extra shows up
  return new Map(files).set(main, `{const $all=[],$plain=v=>{try{return JSON.parse(JSON.stringify(v))}catch{return null}};let $in=0,$new=0,$frame=0,$trying,$tried;`
    + `const $watch=(name,f)=>function(...a){const call=[name,...a.map(v=>typeof v==="number"||typeof v==="string"?v:null)];if($trying){$trying.push(call);return}`
    + `if(!$in){if($frame!==frameCount)$all.push(["frame",$frame=frameCount]);$all.push(call);$new=1;if($all.length>4000)$all.splice(0,2000)}$in++;try{return f.apply(this,a)}finally{$in--}};`
    + watched.map(name => `typeof ${name}==="function"&&(${name}=$watch("${name}",${name}));`).join("")
    // runs the whole program another time with some variables changed, like again({ size: 100 }). Nothing it does shows up.
    // It can also play it: again({}, 60, "mouseX = i; score") runs that code before each of 60 frames, and gives back every answer
    + `const again=(changes={},frames=1,each="")=>{const keep=[mouseX,mouseY,pmouseX,pmouseY,mouseIsPressed,keyIsPressed,keyCode,frameCount];$trying.push(["frame",-1]);let code=${JSON.stringify(files.get(main))};for(const name in changes)code=code.replace(new RegExp("(\\\\b(?:var|let|const)\\\\b[^;]*?\\\\b"+name+"\\\\s*=)[^;,\\\\n]+"),(all,start)=>start+" "+JSON.stringify(changes[name]));`
    + `code=joinFiles(new Map([["again.pjs",code]]),"again.pjs",jsParser).code;const quiet=()=>{};`
    + `try{return eval("(function(print,println,debug,console,$each,$step,${events.join()}){"+code+"\\n{const $got=[];for(let i=0;i<"+frames+";i++){$step(i);$got.push(eval($each));if(draw)draw()}return $got}})")(quiet,quiet,quiet,{log:quiet,info:quiet,warn:quiet,error:quiet},each,i=>{frameCount=i+1;$trying.push(["frame",i])})}catch{return[]}`
    + `finally{[mouseX,mouseY,pmouseX,pmouseY,mouseIsPressed,keyIsPressed,keyCode,frameCount]=keep}};`
    // everything the program made, by name. find("number", "food") gives back the names of its numbers, or only food if there's one called that
    + `let mine={};const find=(type,name)=>{const all=Object.keys(mine).filter(n=>(Array.isArray(mine[n])?"list":typeof mine[n])===type);return all.includes(name)?[name]:all.slice(0,12)};`
    // what something draws, by frame, without it counting as drawn
    + `const drawing=f=>{const keep=$trying;$trying=[["frame",-1]];try{f()}catch{}const all=[];for(const call of $trying)if(call[0]==="frame")all.push([]);else all.at(-1).push(call);$trying=keep;return all.filter(frame=>frame.some(c=>${JSON.stringify([...drawn, "text"])}.includes(c[0])))};`
    + `const $try=code=>{$trying=[];let got;pushMatrix();pushStyle();try{got=$plain(eval(code))}catch{}finally{popStyle();popMatrix()}const drew=$trying;$trying=undefined;return{got,drew}};`
    + `setTimeout(function $tell(){if($new||!$tried){$new=0;if(!$tried)for(const name of ${JSON.stringify(names)})try{mine[name]=eval(name)}catch{}$tried??=${JSON.stringify(goals.map(g => theirNames(g[2] ?? "", files.get(main)!)))}.map($try);globalThis.parent.postMessage({type:"did",calls:$all,tried:$tried},"*")}setTimeout($tell,500)},100)}` + files.get(main));
};

/** Which goals are done */
export const check = (goals: Goal[], files: Files, said: string[], { calls, tried }: Report = { calls: [], tried: [] }) => {
  const code = [...files].filter(([path]) => path !== mainKey && !/\.md$/i.test(path)).map(([, text]) => noComments(text)).join("\n");
  const ran = { said, code, calls, shapes: shapesOf(calls), words: wordsOf(calls), frames: framesOf(calls) };
  return goals.map(([, done], i) => { const drew = tried[i]?.drew ?? []; try { return done({ ...ran, got: tried[i]?.got, drew: shapesOf(drew), drewWords: wordsOf(drew), drewFrames: framesOf(drew) }); } catch { return false; } });
};

const framesOf = (calls: Call[]) => {
  const frames: Call[][] = [[]];
  for (const call of calls) if (call[0] === "frame") frames.push([]); else frames.at(-1)!.push(call);
  return frames.map(shapesOf).filter(f => f.length);
};
const wordsOf = (calls: Call[]) => calls.filter(c => c[0] === "text").map(c => String(c[1]));
/** Every shape in the order it was drawn. x and y are its middle */
export const shapesOf = (calls: Call[]) => {
  const shapes: Shape[] = [];
  let fill = "255";
  for (const [kind, ...args] of calls) {
    if (kind === "fill") fill = args.join();
    if (kind === "noFill") fill = "";
    if (!drawn.includes(kind) || !args.slice(0, 4).every(Number.isFinite)) continue;
    const n = args.map(Number), [x = 0, y = 0, w = 0, h = 0] = n;
    if (kind === "ellipse") shapes.push({ kind, x, y, w, h, fill });
    else if (kind === "rect") shapes.push({ kind, x: x + w / 2, y: y + h / 2, w, h, fill });
    else {
      // for an arc it's only the part you can see
      const [, , , , from = 0, to = 360] = n, spots = kind === "arc" ? Array.from({ length: 41 }, (_, i) => (from + (to - from) * i / 40) * Math.PI / 180).flatMap(at => [x + w / 2 * Math.cos(at), y + h / 2 * Math.sin(at)]) : n;
      const xs = spots.filter((_, i) => i % 2 === 0), ys = spots.filter((_, i) => i % 2), [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      shapes.push({ kind, x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top, fill });
    }
  }
  return [...new Map(shapes.toReversed().map(s => [Object.values(s).join(), s])).values()].reverse().slice(-300); // draw makes the same ones over and over
};

/** Whether the middle of a is on b, give or take a little */
export const isOn = (a: Shape, b: Shape) => Math.abs(a.x - b.x) <= b.w / 2 + 5 && Math.abs(a.y - b.y) <= b.h / 2 + 5;
const close = (a: number, b: number) => Math.min(a, b) >= Math.max(a, b) / 2 - 5;
/** Every two shapes that are side by side and about the same size, left one first */
export const pairsOf = (shapes: Shape[]) => shapes.flatMap(a => shapes.filter(b =>
  a.x < b.x && close(a.w, b.w) && close(a.h, b.h) && Math.abs(a.y - b.y) <= 40 && !isOn(a, b) && !isOn(b, a)).map(b => [a, b] as const));

const plain = (v: unknown) => String(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The same answer, give or take. Numbers can be a little off, and words can have other capitals, spaces and punctuation */
export const like = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => like(v, b[i]));
  const [x, y] = [a, b].map(v => typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN) as [number, number];
  return Number.isNaN(x) || Number.isNaN(y) ? a !== undefined && a !== null && plain(a) === plain(b) : Math.abs(x - y) <= Math.max(.01, Math.abs(y) / 100);
};
/** Whether it printed something, on its own or with other words around it */
export const says = ({ said }: Ran, words: string | number) => said.some(line => like(line, words) || ` ${plain(line)} `.includes(` ${plain(words)} `));
/** Whether something goes from one spot to another while it runs */
export const moves = ({ frames }: Ran) => frames.length > 1 && frames[0]!.some(a => !frames.at(-1)!.some(b => b.kind === a.kind && b.x === a.x && b.y === a.y));
