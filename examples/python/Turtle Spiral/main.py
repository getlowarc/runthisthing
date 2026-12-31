import turtle

turtle.setup(500, 500)  # the size of the window
turtle.bgcolor("black")
turtle.speed(0)  # as fast as it goes
turtle.width(2)

colors = ["red", "orange", "yellow", "lime", "cyan", "violet"]
for i in range(150):
    turtle.color(colors[i % 6])
    turtle.forward(i * 1.6)
    turtle.left(61)

turtle.hideturtle()
turtle.done()
