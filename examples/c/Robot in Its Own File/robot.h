#ifndef ROBOT_H
#define ROBOT_H

typedef struct {
    const char *name;
    int battery;
} Robot;

void work(Robot *robot);
void charge(Robot *robot);

#endif
