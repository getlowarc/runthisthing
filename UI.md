# UI rules

Read this before you change how anything looks, and keep to it. If the site and this page don't match, one of them is a bug.

## First

1. **Use what's already here.** Look in the table below, then at a page that does something close to it.
2. **Don't make a new kind of button, card, menu, popup, message or box.** If nothing fits, ask first.
3. **If a shared piece is wrong, fix the shared piece.** Never patch one page to look different.
4. **To change a rule, change it here and in the shared piece together.** Then every page gets it.

## Shared Pieces

| For | Use | In |
| --- | --- | --- |
| A card | `card` | `src/client/cards.ts` |
| A program's card | `toCard` | `src/client/cards.ts` |
| A card in React | `Card`, `TeamCard` | `src/client/Card.tsx` |
| A grid of cards with sorts | `cardGrid` | `src/client/cards.ts` |
| The [...] on a card | `cardDots`, `cardMenu` | `src/client/cards.ts` |
| The dot on something you select | `pickDot` | `src/client/cards.ts` |
| A popup where you pick programs | `pickPrograms` | `src/client/pick.ts` |
| A popup where you invite people | `pickPeople` | `src/client/pick.ts` |
| The row for something you picked | `pickRow` | `src/client/pick.ts` |
| Picking a picture and a banner | `pickImages` | `src/client/pick.ts` |
| A popup where you pick anything else | `pickSome` | `src/client/pick.ts` |
| A popup with a form | `ask`, `buttons` | `src/client/popup.ts` |
| "Are you sure?" | `sure` | `src/client/popup.ts` |
| Saying yes or no to an invite | `askInvite` | `src/client/popup.ts` |
| Asking someone to sign in | `askSignIn` | `src/client/popup.ts` |
| Any other popup | `popup` | `src/client/popup.ts` |
| Reporting | `askReport` | `src/client/popup.ts` |
| Asking whose changes to keep | `askMerge` | `src/client/program/combine.ts` |
| A line about what someone did | `Activity` | `src/client/comments/parts.tsx` |
| A menu | `openMenu`, `withMenu` | `src/client/menu.ts` |
| A menu inside a menu | `withMenu` in another one's items | `src/client/menu.ts` |
| A message | `tell` | `src/client/tell.ts` |
| Sending something | `send`, `onSend`, `goTo` | `src/client/send.ts` |
| A row where one is picked | `picks` | `src/client/page.ts` |
| The same row in React | `Picks` | `src/client/Card.tsx` |
| A Show More button in React | `ShowMore` | `src/client/Card.tsx` |
| Someone's picture | `avatar` | `src/client/page.ts` |
| Someone's name | `personLink` | `src/client/page.ts` |
| Someone in a list of people | `personRow` | `src/client/page.ts` |
| A number and a word, like 3 programs | `plural` | `src/client/page.ts` |
| A date | `ago`, `longDate`, `monthOf` | `src/client/page.ts` |
| Code in an article | `openExample` | `src/client/editor/Example.tsx` |
| Pictures that might be bad | `covered` | `src/client/covered.ts` |
| A row of bars over time | `bars`, `barKey` | `src/client/bars.ts` |
| An icon | `icon` | `src/client/page.ts` |

Styles are in `src/client/ui.css`, shared pieces first and pages after.

## Where Things Go

- **Top of a page:** title on the left. Sorts and the main button on the right, with the main button last.
- **Under a header:** tabs on the left, that tab's button on the right.
- **Profiles and teams:** the banner is on top, with nothing on it and never dimmed. Under it, picture on the left and everything else beside it. Main button, then [...], on the right. On phones the bio and counts go under the picture, so they get the whole width.
- **Popups:** they slide up from the bottom of the screen, and back down when they close. Title at the top. Cancel, then the main button, at the bottom right. Clicking outside closes the one on top, same as Escape.
- **Invites:** one **Answer** button, which opens a popup with Later, Decline, then the main button. The same for joining, leading a team and owning a program.
- **Popups on phones:** they slide up from the bottom and take the whole width. The title and an X stay at the top, and dragging that bar down closes it. They sit on top of the keyboard, and the keyboard only comes up when you tap a box. `popup` does all of it.
- **Popups where you pick programs or people:** title and X at the top, then the search box with the main button beside it, then the list.
- **Messages:** bottom right corner of the screen. They slide in from the right, and back out. Never inside a page or a popup.

## Cards

- Square picture on top, words under it. Only the bottom corners are round. With no picture it shows an icon on its type's color. A course gets its language's, or green if it isn't about one. Teams are teal.
- Clicking anywhere on the card opens it, or selects it in a list you pick from.
- **[...] goes in the top right**, clear, with nothing behind it until you point at it.
- **The dot goes in the top left**, the same distance from its corner. It's hollow, and fills with the accent color once selected.
- The pin goes by the name at the bottom.
- Counts go along the bottom, in the middle.

## Picking Things

- Programs and people get picked in a popup with a search, whether it's one or several. Never a dropdown.
- For just one, the name is on the left and the buttons are on the right. It says "No program selected" with **Add Program**, then the name with **Change** and **Remove**.
- Pictures and banners use the same row, with both side by side at the top of the popup and the best size under each one. With nothing picked they're gray with an icon.
- Dropdowns are only for short lists of words, like how long or which month. They're a plain `<select>`, and `ui.css` does the rest. The box shows what's picked, and the list is as wide as the box, so it never sticks out the side of a popup.

## Buttons

- `btn-main` is filled, for the main thing to do. One in each spot.
- `btn-second` has an outline, for everything else next to it.
- `btn-danger` is red, for anything that deletes something or takes it away. It asks first, and so does anything you can't undo.
- `btn-icon` is only an icon. It needs an `aria-label`.
- Things people do less often go in a [...] menu, with Delete last.
- Buttons in a tight spot get an icon and a word, and drop to only the icon when there's no room. Put the word in a `word` span and add an `aria-label`.
- Boxes are as tall as the buttons beside them.
- A button that sends something says Loading, and never changes size.

## Words

- Short labels. No sentences that explain how something works.
- **Title case for titles, headings, buttons, tabs, menus and field names:** Start Over, Set as Main File, Back to Sign In. That goes for courses, units, lessons and headings in guides too. Small words like a, the, of, to, in and with stay lowercase, unless they're first or last or part of the verb, like Sign In.
- Normal sentences for everything else: messages, questions, hints inside a box, choices in a list, checkboxes, and links in the middle of a sentence.
- Name a button for what it does, like Add or Invite, not OK.
- Empty lists say "No posts yet." with the class `none`.

## Colors and Icons

- Only use the color variables at the top of `ui.css`, so presets, light and dark all work. The exception is anything on top of a picture.
- `--main` fills main buttons. `--select` is the accent, for anything picked, and for the outline around a focused button.
- `--second` fills badges and counts, with `--second-text` on it. `--second-line` is the same color for words and lines: links, @names, the box you're typing in, and the icons for votes, forks and collaborators.
- Green is good, yellow is careful, red is bad.
- A program without a picture gets its type's color, fading into a darker one, with a white icon. They're at `data-look` in `ui.css`, and a new type needs one.
- Icons are from [Tabler](https://tabler.io/icons).

## Every Screen

- Check it on a computer, on a phone (375 wide) and on a phone on its side (740 by 360).
- On phones, fit more by dropping words. Don't shrink things.
- No boxes around content on phones. It goes edge to edge, with a line between things. New ones go in the list at the end of `ui.css`.
- Everything works with the keyboard, and shows where you are.
- **Writing something:** Enter is a new line, Shift+Enter is two, and Ctrl+Enter sends it, for comments, posts and anything like them. `sends` in `send.ts` does it.
- Check it in light and dark.

`npm test` checks that these pieces are only made in one place, and that everything in the table is real.
