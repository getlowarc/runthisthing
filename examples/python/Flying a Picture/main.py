# The picture is bee.svg
import math
import pygame

pygame.init()
screen = pygame.display.set_mode((400, 400))
clock = pygame.time.Clock()
bee = pygame.image.load("bee.svg")
small = pygame.transform.scale(bee, (50, 50))
frame = 0

while True:
    pygame.event.get()
    frame += 1
    screen.fill("lightgreen")

    for i in range(4):
        screen.blit(small, (30 + i * 95, 320 + 10 * math.sin(frame / 10 + i)))

    angle = frame / 40
    screen.blit(bee, (150 + 110 * math.cos(angle), 110 + 70 * math.sin(angle * 2)))

    pygame.display.flip()
    clock.tick(60)
