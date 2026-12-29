![Bouncing Balls](bouncing/ "split")

Each of these balls has its own spot, its own size and its own speed. You could make twelve variables for that, but there's a better way.

## Keeping It Together

An object is one thing with a few parts, and each part has a name:

```js
var ball = { x: 100, y: 50, size: 40, speed: 3 };
```

It goes in curly brackets. Each part has a name, a colon and a value, with commas between them.

To use a part, put a dot after the object:

```js
ellipse(ball.x, ball.y, ball.size, ball.size);
ball.y = ball.y + ball.speed;
```

You've done this already. `bag.length` is the length part of a list.

## A List of Objects

Put a few of them in a list, and one loop can take care of everybody:

```js
for (var i = 0; i < balls.length; i++) {
    var ball = balls[i];
    ellipse(ball.x, ball.y, ball.size, ball.size);
}
```

`var ball = balls[i]` saves you from typing `balls[i]` over and over. It's still the same ball, so when you change `ball.y`, the one in the list changes.

## Making a Lot of Them

You don't have to type them all. A loop can fill the list, and `random` makes each one different:

```js
var stars = [];
for (var i = 0; i < 100; i++) {
    stars.push({ x: random(0, 400), y: random(0, 400) });
}
```

`[]` is an empty list. Do this above `draw`, or you'll get a hundred more every frame.

## Get Traffic Moving

There are three cars, and only one of them is going anywhere:

![Traffic Jam](traffic/ "split")

It's going pretty fast, too. The loop runs three times, and it moves the same car every time. Which number should be an `i`?

## Try These

1. Add two more balls.
2. Give each ball a `red` part, and use it for the color.
3. Make 100 stars, and make them twinkle by drawing each one a random size.

Put all of it together in [Make It Snow](snowfall.md).
