#include <stdio.h>
#include <unistd.h>

// prints one letter at a time
void slowly(const char *words) {
    for (int i = 0; words[i]; i++) {
        printf("%c", words[i]);
        fflush(stdout); // shows it now, and not when the line is done
        usleep(50000); // a million of these is a second
    }
    printf("\n");
}

int main(void) {
    slowly("Knock knock.");
    sleep(1);
    slowly("Who's there?");
    sleep(1);
    slowly("Lettuce.");
    sleep(1);
    slowly("Lettuce who?");
    sleep(1);
    slowly("Lettuce in, it's cold out here!");
    return 0;
}
