const pen = document.getElementById("game").getContext("2d");
const balls = [];
for (let i = 0; i < 12; i++) {
  balls.push({ x: 40 + i * 28, y: 60 + i * 22, right: 2 + i % 3, down: 3 - i % 4 * 0.5, color: "hsl(" + i * 30 + ", 80%, 60%)" });
}

function draw() {
  pen.clearRect(0, 0, 400, 400); // wipes off the last frame
  pen.fillStyle = "#1c2340";
  pen.fillRect(0, 0, 400, 400);

  for (const ball of balls) {
    ball.x += ball.right;
    ball.y += ball.down;
    if (ball.x < 20 || ball.x > 380) ball.right *= -1;
    if (ball.y < 20 || ball.y > 380) ball.down *= -1;

    pen.fillStyle = ball.color;
    pen.beginPath();
    pen.arc(ball.x, ball.y, 20, 0, Math.PI * 2);
    pen.fill();
  }
  requestAnimationFrame(draw); // runs draw again for the next frame
}
draw();
