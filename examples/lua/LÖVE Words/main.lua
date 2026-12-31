function love.load()
  love.graphics.setBackgroundColor(0.15, 0.15, 0.3)
  big = love.graphics.newFont(60)
  small = love.graphics.newFont(24)
end

function love.draw()
  local wide = love.graphics.getWidth()

  love.graphics.setFont(big)
  love.graphics.setColor(1, 0.85, 0.3)
  love.graphics.printf("Hello!", 0, 70, wide, "center") -- as wide as the window, in the middle

  love.graphics.setFont(small)
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("print puts words at a spot", 60, 220)
  love.graphics.printf("printf goes to the next line when it runs out of room", 60, 290, 300, "left")
  love.graphics.printf("It can go on the right side too", 440, 290, 300, "right")
  love.graphics.printf("The window is " .. wide .. " by " .. love.graphics.getHeight(), 0, 480, wide, "center")
end
