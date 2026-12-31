#include <fstream>
#include <iostream>
#include <string>

int main() {
    // a line at a time
    std::ifstream file("words.txt");
    std::string line;
    int lines = 0;
    while (std::getline(file, line)) {
        lines++;
        std::cout << lines << ". " << line << "\n";
    }

    // or a word at a time
    std::ifstream again("words.txt");
    std::string word, longest;
    while (again >> word) {
        if (word.size() > longest.size()) longest = word;
    }
    std::cout << "The longest word is " << longest << ".\n";
}
