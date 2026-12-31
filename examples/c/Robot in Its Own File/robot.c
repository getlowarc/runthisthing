#include <stdio.h>
#include "robot.h"

void work(Robot *robot) {
    if (robot->battery < 15) {
        printf("%s is too tired.\n", robot->name);
        return;
    }
    robot->battery -= 15;
    printf("%s swept the floor. Battery: %d%%\n", robot->name, robot->battery);
}

void charge(Robot *robot) {
    robot->battery = 100;
    printf("%s is all charged up.\n", robot->name);
}
