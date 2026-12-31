#include <iostream>
#include <memory>
#include <string>
#include <vector>

class Animal {
public:
    Animal(std::string name) : name(name) {}
    virtual ~Animal() { std::cout << name << " went to bed\n"; }
    virtual void talk() const = 0; // every animal has its own

protected:
    std::string name;
};

class Cow : public Animal {
public:
    using Animal::Animal;
    void talk() const override { std::cout << name << " says moo\n"; }
};

class Frog : public Animal {
public:
    using Animal::Animal;
    void talk() const override { std::cout << name << " says ribbit\n"; }
};

int main() {
    // a unique_ptr cleans up after itself
    std::vector<std::unique_ptr<Animal>> zoo;
    zoo.push_back(std::make_unique<Cow>("Bessie"));
    zoo.push_back(std::make_unique<Frog>("Hops"));

    for (const auto &animal : zoo) animal->talk();
}
