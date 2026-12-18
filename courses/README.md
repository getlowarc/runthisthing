# Courses

Each folder here is a course on the Learn page. The folder's name is its address, so `making-a-game` is at `/course?making-a-game`.

`course.json` says what's in it:

```json
{
  "name": "Making a game",
  "order": 1,
  "picture": "cover.png",
  "lessons": [
    { "id": "setup", "name": "Set up your files" },
    { "id": "moving", "name": "Move the player", "video": "aqz-KE-bpKQ" }
  ]
}
```

- `order` is where the course goes on the Learn page. `picture` is optional.
- Lessons show up in the order they're listed. You can rename or move them, but never change an `id`. It's how we know which lessons someone finished.
- A lesson's text goes in `setup.md`, named after its `id`. Videos can have one too, for notes.
- `video` is the end of the YouTube link, after `v=`.
- Articles can use pictures from the same folder, like `![The player](player.png)`, and link to other lessons, like `[moving](moving.md)`.

There's a made-up course in `tests/courses`. It only shows up with `npm run dev`. `npm test` checks that nothing is missing.
