# Draw a Face

Time to make something of your own. It can be a person, a cat, a monster, or whatever you want. The head is already there.

## Build It

1. **Pick your colors.** Change the background and the head.
2. **Add the eyes.** Two circles, with two smaller ones on top. If they don't show up, check the order.
3. **Add a mouth.** An `ellipse` or a `rect` works fine. `arc` makes a good smile, and it's explained below.
4. **Add everything else.** Ears, hair, a hat, horns. `triangle` is good for ears.

Run it after every shape. It's a lot easier to find a mistake when you've only added one thing.

## Half Circles

`arc` draws part of an ellipse. The first four numbers are the same, and the last two are where it starts and stops:

```js
noFill();
stroke(0, 0, 0);
strokeWeight(8);
arc(60, 360, 100, 100, 180, 360);
arc(x, y, width, height, start, stop);
```

`start` and `stop` are degrees, like in a circle. `0` is on the right side, and it goes around by way of the bottom. So `180` to `360` is the top half, like a hill. What would you change to make it a smile?

## Straight Lines

A `line` goes from one spot to another:

```js
line(200, 40, 200, 100);
line(x1, y1, x2, y2);
```

Lines use the `stroke` color, so they don't show up after `noStroke`. Good for whiskers and hair.

## Keep It

Press **Fork** to save your face as your own program. You need an account for that. Then share the link in the discussion, so everyone can see it.
