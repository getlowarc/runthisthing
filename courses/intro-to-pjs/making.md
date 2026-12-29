Here's a whole forest. Look at the bottom of the code, though. It only takes one line to make a tree.

![Forest](forest/ "split")

## What a Function Is

A function is some code with a name. Say the name, and the code runs. You've been using them this whole time, since `rect` and `ellipse` are functions somebody else wrote. This one's yours:

```js
var drawTree = function(x, y) {
    fill(120, 80, 40);
    rect(x - 10, y - 60, 20, 60);
    fill(40, 140, 70);
    ellipse(x, y - 90, 90, 90);
};
```

- `drawTree` is the name. You pick it, like you do for a variable.
- `x` and `y` are for whatever you want to tell it. Here, it's where the tree goes.
- The code between the `{` and the `}` is what it does.

## Using It

Making a function doesn't do anything by itself. It's like writing down a recipe. To cook it, you have to **call** it:

```js
drawTree(80, 300);
drawTree(x, y);
```

Now `x` is `80` and `y` is `300`, but only inside of `drawTree`, and only for that tree. The next call gets its own numbers.

If you want all of the trees to have apples, you only have to change it in one place.

## Where Are the Fish?

There's a perfectly good fish in this code, but the water is empty:

![Empty Water](empty/ "split")

There's no error, either. Nobody ever called `drawFish`. Put at least two fish in there.

## Try These

1. Put five more trees in the forest. The ones that are further down should come last. Why?
2. Give every tree three apples.
3. Make a `drawCloud` function, and use it a few times.

Trees come in different sizes, though. That's next, in [Telling It More](parameters.md).
