-- The size comes from conf.lua. Press Escape to stop
local slowest = 0

function love.load()
  love.graphics.setBackgroundColor(1, 1, 1)
  love.graphics.setFont(love.graphics.newFont(20))
end

function love.keypressed(key)
  if key == "escape" then love.event.quit() end
end

function love.draw()
  local time = love.timer.getTime()
  slowest = math.max(slowest, love.timer.getDelta())

  love.graphics.setLineWidth(14)
  love.graphics.setColor(0.9, 0.9, 0.9)
  love.graphics.circle("line", 200, 160, 100)
  love.graphics.setColor(0.9, 0.3, 0.4)
  love.graphics.circle("fill", 200 + 100 * math.cos(time * 2), 160 + 100 * math.sin(time * 2), 18)

  love.graphics.setColor(0, 0, 0)
  love.graphics.printf(string.format("%.1f", time), 0, 150, 400, "center")
  love.graphics.printf(love.timer.getFPS() .. " frames a second", 0, 310, 400, "center")
  love.graphics.printf(string.format("Slowest frame: %.3f seconds", slowest), 0, 345, 400, "center")
end
