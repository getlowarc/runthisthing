# Contributing to RunThisThing

Thanks for wanting to help! You don't need to be an expert.

## Ideas

Post them in [Discussions](https://github.com/getlowarc/runthisthing/discussions), big or small.

## Bugs

[Open an issue](https://github.com/getlowarc/runthisthing/issues/new/choose). If it's a security problem, follow the [security policy](SECURITY.md) instead so it stays private.

## Code

For anything big, start a discussion first so you don't spend time on something that might not fit.

1. Fork the repo and make a branch from `development`.
2. Make your change. Keep it to one thing, so it's easier to review.
3. Open a pull request to `development`. `main` is what the live site runs from, and it only takes changes from `development`.

A maintainer reviews every change before it goes in. We won't be able to use everything, but we'll try to explain why when we don't.

## Running it

You need [Node](https://nodejs.org) 22 or newer. Run `npm install` first, then:

- `npm run dev` opens the screens. The real pages are in `pages/`, and ones with made-up data are in `tests/`. It also runs people's programs at addresses like http://name.localhost:5173, with the files in `sandbox/`.
- `npm run server` starts the server at http://localhost:8787 with its own database on your computer. You don't need a Cloudflare account.
- With both running, http://localhost:5173/account signs you up for real. Emails don't get sent, they show up in the server's window.
- `npm run check` and `npm test` should both pass before you send a pull request.

## License

By contributing, you agree that your work is shared under the project's [AGPL-3.0 license](../LICENSE). Only send code you wrote or have permission to use, and say where it came from if it isn't yours.

## Be kind

Everyone here follows the [code of conduct](CODE_OF_CONDUCT.md).
