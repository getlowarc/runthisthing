local time = 0

function love.load()
  love.graphics.setBackgroundColor(0.6, 0.85, 1)
end

function love.update(dt)
  time = time + dt -- seconds since the last frame
end

local function windmill(x, y, size, speed)
  love.graphics.push() -- pop puts everything back how it was
  love.graphics.translate(x, y)
  love.graphics.scale(size)

  love.graphics.setColor(0.6, 0.4, 0.3)
  love.graphics.polygon("fill", -25, 0, 25, 0, 40, 220, -40, 220)

  love.graphics.rotate(time * speed)
  love.graphics.setColor(1, 1, 1)
  for i = 1, 4 do
    love.graphics.rotate(math.pi / 2)
    love.graphics.rectangle("fill", 0, -14, 120, 28)
  end
  love.graphics.pop()
end

function love.draw()
  love.graphics.setColor(0.4, 0.75, 0.4)
  love.graphics.rectangle("fill", 0, 420, 800, 180)
  windmill(200, 240, 1, 1)
  windmill(480, 330, 0.6, -1.5)
  windmill(680, 280, 0.8, 2)
end
