# Ruby can use the page like JavaScript does
require "js"

document = JS.global[:document]
canvas = document.createElement("canvas")
canvas[:width] = 400
canvas[:height] = 400
document[:body].appendChild(canvas)

pen = canvas.getContext("2d")
colors = ["#e0115f", "#ff7f50", "#ffd166", "#06d6a0", "#118ab2"]
time = 0

loop do
  pen[:fillStyle] = "#1b1b2f"
  pen.fillRect(0, 0, 400, 400)

  colors.each_with_index do |color, i|
    pen[:fillStyle] = color
    y = 180 + 90 * Math.sin(time / 20.0 + i * 0.7)
    pen.fillRect(50 + i * 65, y, 40, 40)
  end

  time += 1
  sleep 1 / 60.0
end
