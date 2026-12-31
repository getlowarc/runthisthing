import pygame

pygame.init()
screen = pygame.display.set_mode((400, 400))
font = pygame.font.Font(None, 28)
clock = pygame.time.Clock()

while True:
    pygame.event.get()
    screen.fill("white")

    pygame.draw.rect(screen, "tomato", (30, 40, 90, 60))
    pygame.draw.rect(screen, "tomato", (155, 40, 90, 60), border_radius=20)
    pygame.draw.rect(screen, "tomato", (280, 40, 90, 60), 5)  # the last number makes it an outline

    pygame.draw.circle(screen, "royalblue", (75, 180), 40)
    pygame.draw.ellipse(screen, "royalblue", (150, 155, 100, 50))
    pygame.draw.arc(screen, "royalblue", (285, 140, 80, 80), 0, 3.14, 6)

    pygame.draw.polygon(screen, "seagreen", [(75, 250), (30, 320), (120, 320)])
    pygame.draw.line(screen, "seagreen", (155, 320), (245, 250), 6)
    pygame.draw.lines(screen, "seagreen", False, [(280, 320), (305, 250), (330, 320), (365, 250)], 6)

    words = font.render("Words are a picture you make", True, "black")
    screen.blit(words, (200 - words.get_width() / 2, 355))

    pygame.display.flip()
    clock.tick(60)
