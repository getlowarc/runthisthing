// robot.h says what's in robot.c, so this file can use it
#include <stdio.h>
#include "robot.h"

int main(void) {
    Robot rusty = {"Rusty", 30};
    work(&rusty);
    work(&rusty);
    work(&rusty);
    charge(&rusty);
    work(&rusty);
    return 0;
}
