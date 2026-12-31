# Use other files by their names, without the .py
import sounds
from animals.bear import Bear

bruno = Bear("Bruno")
bruno.eat("berries")
bruno.eat("fish")

print(bruno.name, "says", sounds.loud("grr"))
