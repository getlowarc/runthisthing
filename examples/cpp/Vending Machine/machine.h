#pragma once
#include <string>

class Machine {
public:
    void put(int cents);
    std::string buy(const std::string &snack, int price);

private:
    int money = 0;
};
