import itertools
import math

shirts = ["red", "blue", "striped"]
pants = ["jeans", "shorts"]

for shirt, pant in itertools.product(shirts, pants):
    print(shirt, "shirt and", pant)

print("That's", len(shirts) * len(pants), "outfits.")
print("You can put 10 books in order", format(math.factorial(10), ","), "ways.")
print("The square root of 2 is", math.sqrt(2))
