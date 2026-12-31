-- Click it first. Hold the arrow keys to move, and type anything
local x, y = 400, 300
local typed, last, letGo = "", "nothing", "nothing"

function love.load()
  love.keyboard.setKeyRepeat(true) -- holding a key types it over and over
  love.graphics.setBackgroundColor(0.95, 0.9, 1)
  love.graphics.setFont(love.graphics.newFont(24))
end

function love.update(dt)
  if love.keyboard.isDown("right") then x = x + 300 * dt end
  if love.keyboard.isDown("left") then x = x - 300 * dt end
  if love.keyboard.isDown("down") then y = y + 300 * dt end
  if love.keyboard.isDown("up") then y = y - 300 * dt end
end

function love.keypressed(key)
  last = key
  if key == "backspace" then typed = typed:sub(1, -2) end
end

function love.keyreleased(key)
  letGo = key
end

function love.textinput(words)
  typed = (typed .. words):sub(-30)
end

function love.draw()
  love.graphics.setColor(0.5, 0.3, 0.9)
  love.graphics.rectangle("fill", x - 30, y - 30, 60, 60)
  love.graphics.setColor(0, 0, 0)
  love.graphics.print("Pressed: " .. last, 30, 30)
  love.graphics.print("Let go: " .. letGo, 30, 65)
  love.graphics.print("Typed: " .. typed, 30, 540)
end
