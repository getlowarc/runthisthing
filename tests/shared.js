// Fake data for the test pages. Everything from page.ts and cards.ts works here too, without importing it
import * as cards from "/src/client/cards.ts";
import * as page from "/src/client/page.ts";
import * as top from "/src/client/program/top.ts";

const art = (w, h, body) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`);
const programs = [
  ["Space Dodge", "orbitkid", 1284, 96, 3, art(200, 200, '<path fill="#12122b" d="M0 0h200v200H0z"/><g fill="#fff"><circle cx="30" cy="40" r="2"/><circle cx="160" cy="30" r="3"/><circle cx="60" cy="120" r="2"/><circle cx="175" cy="110" r="2"/></g><circle cx="140" cy="70" r="22" fill="#b98a5a"/><circle cx="50" cy="75" r="13" fill="#8c8c99"/><path fill="#ff5d5d" d="M100 130l20 45H80z"/>')],
  ["Hills (wide, gets cropped)", "pixelfern", 128400, 1520, 12, art(400, 200, '<path fill="#9fd8ff" d="M0 0h400v200H0z"/><circle cx="200" cy="60" r="26" fill="#ffd84d"/><path fill="#5aa552" d="M0 200q100-120 200-40t200-30v70z"/>')],
  ["A really long program name that won't fit", "someone-with-a-long-username", 7, 0, 1, art(200, 200, '<path fill="#fff" d="M0 0h200v200H0z"/><g fill="none" stroke="#222" stroke-width="4"><circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="45"/><circle cx="100" cy="100" r="20"/></g>')],
  ["No thumbnail yet", "newperson", 0, 0, 1, ""],
].map(([name, by, likes, forks, developers, img]) => cards.toCard({ name, by, likes, forks, developers, img }));
// more fake programs, delete later
const square = hue => art(24, 24, `<path fill="hsl(${hue} 60% 45%)" d="M0 0h24v24H0z"/><circle cx="12" cy="12" r="6" fill="#fff"/>`);
const mine = ["Space Dodge", "Hills", "Circles", "Snake but worse", "A really long program name that won't fit", "Untitled", "Clock", "Maze", "Paint", "Pong", "Fireworks", "Calculator", "Rain", "Tic tac toe"]
  .map((name, i) => [name, i === 5 ? "" : square(i * 47)]);

const fake = { name: "orbitkid", unread: 3 };
const fakes = { user: { ...fake, programs: mine.map(([name, img]) => ({ name, img })) }, fresh: { ...fake, programs: [] }, out: {} };
const show = (who, at) => page.show(fakes[who] ?? who, at);

const example = {
  by: "pixelfern", tabs: ["Run", "Code", "Docs", "Discussion", "Forks", "Developers"], to: t => "/" + t.toLowerCase(),
  counts: { Discussion: 24, Forks: 18, Developers: 5 }, likes: 342, liked: 0, canSave: false, onLike: async () => true,
};
const programTop = (selected, name) => top.programTop(selected, name, example);

const pick = (row, then) => row.onclick = e => {
  const b = e.target.closest(".btn");
  if (!b) return;
  row.querySelector(".is-selected")?.classList.remove("is-selected");
  b.classList.add("is-selected");
  then?.(b);
};

Object.assign(globalThis, page, cards, { pick, art, square, programs, mine, show, programTop });
