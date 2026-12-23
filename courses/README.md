# Courses

Each folder here is a course on the Learn page. The folder's name is its address, so `making-a-game` is at `/course/making-a-game`.

`course.json` says what's in it:

```json
{
  "name": "Making a game",
  "order": 1,
  "picture": "cover.png",
  "units": [
    {
      "name": "Getting started",
      "lessons": [
        { "id": "setup", "name": "Set up your files" },
        { "id": "moving", "name": "Move the player", "video": "aqz-KE-bpKQ" },
        { "id": "moving-quiz", "name": "Moving around", "quiz": true },
        { "id": "final", "name": "Final test", "test": true }
      ]
    }
  ]
}
```

- `order` is where the course goes on the Learn page. `picture` is optional.
- Units and lessons show up in the order they're listed. You can rename them, or move a lesson to another unit, but never change an `id`. It's how we know which lessons someone finished, and which comments go under it. Two lessons in a course can't have the same one.
- A lesson's text goes in `setup.md`, named after its `id`. Videos can have one too, for notes.
- `video` is the end of the YouTube link, after `v=`.
- Every article and video gets a discussion under it. Quizzes and tests don't.
- Articles can use pictures from the same folder, like `![The player](player.png)`, and link to other lessons, like `[moving](moving.md)`.

There's a made-up course in `tests/courses`. It only shows up with `npm run dev`. `npm test` checks that nothing is missing.

## Quizzes and tests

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
