#include <stdio.h>
#include <stdlib.h>
#include <time.h>

int main(void) {
    srand(time(0)); // or you'd get the same numbers every time

    int a = rand() % 6 + 1; // from 1 to 6
    int b = rand() % 6 + 1;
    printf("You rolled %d and %d.\n", a, b);
    if (a == b) printf("Doubles!\n");

    int tries = 0;
    do {
        a = rand() % 6 + 1;
        b = rand() % 6 + 1;
        tries++;
    } while (a + b != 12);
    printf("It took %d more tries to get two sixes.\n", tries);
    return 0;
}
