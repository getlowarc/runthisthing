Code breaks all the time, for everybody. Most of the time the program tells you where to look.

This is supposed to be a smiley face. Run it.

![Smiley Face](face/ "split")

It stopped after the head. There's a red number on **Console** too, which means something went wrong. Open it.

![The console, with an error in it](console.png)

That tells you two things:

- **What happened.** It doesn't know what `elipse` is.
- **Where.** It's in `main.pjs`, on line 10.

Look at line 10, then look at line 11. One of them is spelled wrong. Fix it, and you get the whole face.

## When There's No Error

Sometimes the code runs fine and still does the wrong thing. This one is supposed to draw a ball:

![Missing Ball](missing/ "split")

Run it and open the console. There's no error, but there's a message. The last line of the code put it there with `println`, which writes whatever you want in the console.

It says `x is 500`. The picture is only 400 wide, so the ball is off the side where you can't see it. Change `500` to `200` and it comes back.

When you're stuck, use `println` to check your numbers. One of them usually isn't what you thought.

## If You're Still Stuck

- Undo your last change and see if it works again.
- If a program freezes, press **Stop**.
- Ask in the discussion under the lesson. Say what you wanted, what happened instead, and what the console says.
