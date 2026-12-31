import turtle

turtle.speed(5)
turtle.width(4)
turtle.color("green", "gold")  # the line, then the inside

turtle.penup()  # moves without drawing
turtle.goto(-120, 40)
turtle.pendown()

turtle.begin_fill()
for i in range(5):
    turtle.forward(240)
    turtle.right(144)
turtle.end_fill()

turtle.hideturtle()
turtle.done()
