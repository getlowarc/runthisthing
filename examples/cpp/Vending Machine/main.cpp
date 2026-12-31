// The class is in machine.h, and what it does is in machine.cpp
#include <iostream>
#include "machine.h"

int main() {
    Machine machine;
    machine.put(100);
    std::cout << machine.buy("chips", 75) << "\n";
    std::cout << machine.buy("juice", 50) << "\n";
    machine.put(25);
    std::cout << machine.buy("juice", 50) << "\n";
}
