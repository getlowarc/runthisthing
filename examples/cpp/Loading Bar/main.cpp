#include <chrono>
#include <iostream>
#include <string>
#include <thread>

int main() {
    for (int i = 1; i <= 10; i++) {
        std::this_thread::sleep_for(std::chrono::milliseconds(300));
        std::cout << "[" << std::string(i, '#') << std::string(10 - i, '.') << "] " << i * 10 << "%" << std::endl;
    }
    std::cout << "Done! It didn't load anything.\n";
}
