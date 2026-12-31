// This says what every racer has
interface Racer {
  name: string;
  face: string;
  at: number;
}

const racers: Racer[] = [
  { name: "Turtle", face: "\u{1F422}", at: 0 },
  { name: "Rabbit", face: "\u{1F407}", at: 0 },
  { name: "Snail", face: "\u{1F40C}", at: 0 },
];
const winner = document.getElementById("winner") as HTMLElement;
let timer: number | undefined;

function show(): void {
  document.getElementById("track")!.innerHTML = racers
    .map(racer => `<div class="lane"><span style="margin-left: ${racer.at}%">${racer.face}</span></div>`)
    .join("");
}

function step(): void {
  for (const racer of racers) racer.at += Math.random() * 3;
  show();
  const first: Racer | undefined = racers.find(racer => racer.at > 80);
  if (first) {
    clearInterval(timer);
    winner.textContent = first.name + " wins!";
  }
}

document.getElementById("go")!.onclick = () => {
  clearInterval(timer);
  for (const racer of racers) racer.at = 0;
  winner.textContent = "Go!";
  timer = setInterval(step, 50);
};
show();
