A small program can be one file. Once it gets bigger, it's easier to find things when they're split up.

This webpage has three. The tabs on top switch between them.

![Click Counter](clicker/ "split")

- `index.html` is what's on the page.
- `style.css` is how it looks.
- `script.js` is what it does.

Try changing something in each one:

1. In `index.html`, change `Click me` to something else.
2. In `style.css`, change `gold` to `tomato`.
3. In `script.js`, change `+ 1` to `+ 10`.

## The File List

In your own programs, all of the files are in a list on the left. On a phone, the first button above the code opens it.

![The file list, with a file's menu open](tree.png)

- The two buttons with a plus make a new file or a new folder.
- **Add Files** brings in files from your computer. You can also drag files or whole folders into the list.
- Right click a file for **Rename** and **Delete**. On a phone, press the **...** next to it.
- Drag a file onto a folder to put it in there.

The end of the name matters. `player.js` is JavaScript, and `player.css` is something else.

If you rename a file, change its name in your code too. The code will still be looking for the old one.

## The Main File

The file with the little house is the main file. That's the one that runs. To pick a different one, open its menu and press **Set as Main File**.

The others only do something if the main file uses them. On a webpage or in p5.js, that's what `<link>` and `<script>` are for. PJS uses `import`, like on line 1 here:

![Faces](faces/ "split")

`face.pjs` knows how to draw a face, and `main.pjs` says where they go. Add `face(300, 300);` to the end of `main.pjs` and you get another one.

## Pictures

You can only add code and text, so no photos or sounds. You can add `.svg` files, which are pictures made out of code, or draw what you need in the program.

Now that you have some files, you should probably [save them](saving.md).
