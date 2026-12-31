function love.load()
  love.graphics.setBackgroundColor(1, 1, 1)
end

function love.draw()
  local g = love.graphics
  g.setLineWidth(6)

  -- "fill" is all of it, and "line" is only the edge
  g.setColor(1, 0.4, 0.4) -- colors go from 0 to 1
  g.rectangle("fill", 60, 60, 160, 110)
  g.rectangle("line", 320, 60, 160, 110)

  g.setColor(1, 0.7, 0.2)
  g.circle("fill", 660, 115, 60)

  g.setColor(0.3, 0.75, 0.45)
  g.ellipse("fill", 140, 300, 90, 50)
  g.arc("fill", 400, 330, 80, math.pi, math.pi * 2)
  g.polygon("fill", 660, 230, 590, 350, 730, 350)

  g.setColor(0.3, 0.5, 1)
  g.line(60, 520, 130, 430, 200, 520, 270, 430)
  g.setPointSize(6)
  for i = 0, 400, 10 do
    g.points(340 + i, 480 + 40 * math.sin(i / 25))
  end
end
