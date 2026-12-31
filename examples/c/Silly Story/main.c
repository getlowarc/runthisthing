// Answer in the console, and it puts your words in a story
#include <stdio.h>
#include <string.h>

int main(void) {
    char animal[20], place[40];
    int number;

    printf("An animal: ");
    scanf("%19s", animal); // one word
    printf("A number: ");
    scanf("%d", &number);
    while (getchar() != '\n') {} // skips the rest of that line

    printf("A place: ");
    fgets(place, 40, stdin); // a whole line, spaces too
    place[strcspn(place, "\n")] = 0; // takes the Enter off the end

    printf("\n%d %ss walked into %s.\n", number, animal, place);
    printf("Nobody knew what to do with %d %ss.\n", number, animal);
    return 0;
}
