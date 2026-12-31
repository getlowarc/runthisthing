-- Hold the mouse to charge up, and let go to drop it. Scroll to change the size
local size, charge = 40, 0
local dots = { { x = 250, y = 330, size = 50 }, { x = 420, y = 240, size = 30 }, { x = 560, y = 360, size = 70 } }
local far = 0

function love.load()
  love.mouse.setVisible(false) -- hides the arrow
  love.graphics.setBackgroundColor(0.1, 0.12, 0.2)
  love.graphics.setFont(love.graphics.newFont(22))
end

function love.update(dt)
  if love.mouse.isDown(1) then charge = charge + 60 * dt end
end

function love.mousepressed(x, y, button)
  charge = 0
end

function love.mousereleased(x, y, button)
  table.insert(dots, { x = x, y = y, size = size + charge })
  if #dots > 40 then table.remove(dots, 1) end
  charge = 0
end

function love.mousemoved(x, y, dx, dy)
  far = far + math.abs(dx) + math.abs(dy) -- how far it went since last time
end

function love.wheelmoved(x, y)
  size = math.max(10, math.min(100, size + y * 5))
end

function love.draw()
  for i, dot in ipairs(dots) do
    love.graphics.setColor(0.4 + i % 4 * 0.2, 0.5, 1 - i % 3 * 0.25)
    love.graphics.circle("fill", dot.x, dot.y, dot.size)
  end

  local x, y = love.mouse.getPosition()
  love.graphics.setColor(1, 1, 1)
  love.graphics.circle("line", x, y, size + charge)
  love.graphics.print("Mouse: " .. math.floor(love.mouse.getX()) .. ", " .. math.floor(love.mouse.getY()), 20, 20)
  love.graphics.print("It's gone " .. math.floor(far) .. " pixels", 20, 50)
end
