# Courses

Each folder here is a course on the Learn page. The folder's name is its address, so `making-a-game` is at `/course/making-a-game`.

`course.json` says what's in it:

```json
{
  "name": "Making a Game",
  "order": 1,
  "type": "pjs",
  "version": "1.0",
  "updated": "2026-12-23",
  "picture": "cover.png",
  "units": [
    {
      "name": "Getting Started",
      "lessons": [
        { "id": "setup", "name": "Set Up Your Files" },
        { "id": "moving", "name": "Move the Player", "video": "aqz-KE-bpKQ" },
        { "id": "player", "name": "Draw the Player", "project": true },
        { "id": "moving-quiz", "name": "Moving Around", "quiz": true },
        { "id": "final", "name": "Final Test", "test": true }
      ]
    }
  ]
}
```

- `order` is where the course goes on the Learn page. `picture` is optional.
- `type` is for a course about one kind of program, like `pjs`. Its card gets that type's icon and color. Without it, it gets a school cap.
- `version` and `updated` show at the top of the course. Change both when a lesson is new or different, and leave them for typos. Go up by 0.1, or to the next whole number for a big redo.
- Units and lessons show up in the order they're listed. You can rename them, or move a lesson to another unit, but never change an `id`. It's how we know which lessons someone finished, and which comments go under it. Two lessons in a course can't have the same one.
- A lesson's text goes in `setup.md`, named after its `id`. Videos can have one too, for notes.
- `video` is the end of the YouTube link, after `v=`.
- Every article, video and project gets a discussion under it. Quizzes and tests don't.
- Articles can use pictures from the same folder, like `![The player](player.png)`, and link to other lessons, like `[moving](moving.md)`.

## Code in an Article

Put the files in a folder in the course, like `making-a-game/ball/`, and add this on a line of its own:

```md
![Bouncing Ball](ball/ "split")
```

- It starts on `editor`, `split` or `run`. Phones don't have room for `split`, so they start on the code.
- It runs `index.html`, or the file called `main`, like `main.pjs`. More than one file gets tabs.
- The name in the brackets is what a fork gets called.

## Projects

A project is a program with goals, and it's finished once they're all done. Add `"project": true` to the lesson, then make these, named after its `id`:

- `face/` has the files it starts with. The instructions go in `face/README.md`, which shows up under Docs, and comes along when you fork it.
- `face.ts` has the tasks.
- `face.md` is optional, and goes under the project. Never show a finished one, since that gives away the answer.

Each goal is what to do, how to tell, and maybe some code to try inside the program. That code can be a variable or a function they made, and nothing it draws shows up:

```ts
import { like, optional, pairsOf, says, type Goal } from "../../src/goals.ts";

export default [
  ["Draw two eyes", ({ shapes }) => pairsOf(shapes).length > 0],
  ["Print your score", ran => says(ran, "score")],
  ["Write a function that gives back twice as much", ({ got }) => (got as unknown[]).some(all => like(all, [8, 0, -6])), `find("function").map(name => [4, 0, -3].map(n => mine[name](n)))`],
  ["Use one variable for how many balloons there are", ({ drewFrames }) => drewFrames.some(frame => frame.length === 7), `for (const name of find("number")) again({ [name]: 7 })`],
  optional("Draw at least 20 shapes", ({ shapes }) => shapes.length >= 20),
] satisfies Goal[];
```

| It gets | What it is | Types |
| --- | --- | --- |
| `said` | Each thing it printed | All |
| `code` | Its code, without comments | All |
| `shapes`, `words`, `calls` | What it drew | PJS |
| `frames` | What it drew in each frame, for things that move | PJS |
| `got`, `drew`, `drewWords` | What the goal's own code gave back and drew | PJS |

- `optional` is for anyone who wants to do more. The project is finished without it. Put those last.
- **Close enough counts.** Anything a person would say yes to should pass, so use `like`, `says`, `isOn`, `pairsOf` and `moves` instead of exact numbers and words.
- **Go by the picture first, then by what it does.** Only check `code` when neither can tell. There's usually more than one way to write something.
- **Don't make them use a name.** `find("number", "food")` gives back the names of all the numbers they made, or only `food` if there is one. It can look for a `"function"`, `"string"` or `"list"` too, and `mine[name]` is what's in it. Try each one, and see if any of them does the job.
- `drawing(() => mine[name](50, 60))` gives back what something draws, in a list for each frame. `shapesOf` turns that into shapes.
- Try a function with a few different numbers, or someone can give back the one answer.
- `again({ size: 100 })` runs the whole program another time with that variable changed. `drew` has what it drew.
- `again({}, 60, "mouseX = i; score")` plays it for 60 frames. The code runs before each one, and can use anything in the program. `i` is which frame it is. `got` is every answer, and `drewFrames` is what each frame drew.
- The goal's own code runs once, right after the program starts. If it changes something, put it back.

Code in an article can have tasks too. For `ball/`, put them in `ball.ts`. They're only there to say when you've got it, so the lesson doesn't wait for them.

There's a made-up course in `tests/courses`. It only shows up with `npm run dev`. `npm test` checks that nothing is missing.

## Quizzes and Tests

A quiz checks each answer as you go. A test gives you a score at the end, and you need 80% to finish it. You can take both as many times as you want.

Their questions have the answers in them, so never put them in this folder. They go in a folder somewhere else, like `making-a-game/moving-quiz.json`, named after the course and the `id`:

```json
[
  {
    "ask": "Which one moves the player right?",
    "choices": ["`x += 5`", "`x -= 5`"],
    "right": "`x += 5`",
    "why": "`x` gets bigger as you go right."
  }
]
```

- `right` has to match one of the choices exactly. `why` is optional, and tests don't show it.
- `npm run quizzes -- that-folder` puts them on your own computer. Add `--remote` for the real site.
