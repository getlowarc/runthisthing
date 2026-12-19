# Contributing to RunThisThing

Thanks for wanting to help! You don't need to be an expert.

## Ideas

Post them in [Discussions](https://github.com/getlowarc/runthisthing/discussions), big or small.

## Bugs

[Open an issue](https://github.com/getlowarc/runthisthing/issues/new/choose). If it's a security problem, follow the [security policy](SECURITY.md) instead so it stays private.

## Code

We aren't taking code from outside the team right now, so please don't send pull requests. The code is still open. You can read it, run it, and change your own copy under the [AGPL-3.0 license](../LICENSE). If we start taking code later, we'll post how it works first.

## Running it

You need [Node](https://nodejs.org) 22 or newer. Run `npm install` first, then:

- `npm run dev` opens the screens. The real pages are in `pages/`, and ones with made-up data are in `tests/`. It also runs people's programs at addresses like http://name.localhost:5173, with the files in `sandbox/`.
- `npm run server` starts the server at http://localhost:8787 with its own database on your computer. You don't need a Cloudflare account.
- With both running, http://localhost:5173/account signs you up for real. Emails don't get sent, they show up in the server's window.

## Good to know

Helping is voluntary and unpaid. When you share an idea, a bug report or feedback, RunThisThing can use it for free, now and later. Only share things you're okay with that for.

## Be kind

Everyone here follows the [code of conduct](CODE_OF_CONDUCT.md).
