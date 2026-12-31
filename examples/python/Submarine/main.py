# Arrow keys to move. Click to send it somewhere
import pygame

pygame.init()
screen = pygame.display.set_mode((400, 400))
clock = pygame.time.Clock()
x, y = 200, 200
bubbles = []
frame = 0

while True:
    for event in pygame.event.get():
        if event.type == pygame.MOUSEBUTTONDOWN:
            x, y = event.pos

    keys = pygame.key.get_pressed()  # everything you're holding
    if keys[pygame.K_RIGHT]:
        x += 4
    if keys[pygame.K_LEFT]:
        x -= 4
    if keys[pygame.K_UP]:
        y -= 4
    if keys[pygame.K_DOWN]:
        y += 4

    frame += 1
    if frame % 15 == 0:  # a new bubble 4 times a second
        bubbles.append([x - 45, y])
    for bubble in bubbles:
        bubble[1] -= 2
    bubbles = [bubble for bubble in bubbles if bubble[1] > 0]

    screen.fill("navy")
    pygame.draw.rect(screen, "tan", (0, 360, 400, 40))
    for bubble in bubbles:
        pygame.draw.circle(screen, "lightblue", bubble, 5, 1)
    pygame.draw.ellipse(screen, "gold", (x - 45, y - 22, 90, 44))
    pygame.draw.rect(screen, "gold", (x - 12, y - 38, 24, 20))
    pygame.draw.circle(screen, "lightblue", (x + 18, y), 10)
    pygame.display.flip()  # shows what you drew
    clock.tick(60)  # 60 frames a second
