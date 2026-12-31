#include <stdio.h>

int main(void) {
    FILE *file = fopen("level.txt", "r");
    if (!file) {
        printf("There's no level.txt.\n");
        return 1;
    }

    char line[100];
    int coins = 0;
    while (fgets(line, 100, file)) {
        printf("%s", line);
        for (int i = 0; line[i]; i++) {
            if (line[i] == 'o') coins++;
        }
    }
    fclose(file);

    printf("\nThere are %d coins.\n", coins);
    return 0;
}
