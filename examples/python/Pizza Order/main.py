# input waits for you to type in the console. It always gives you words, so int turns them into a number
name = input("What's your name? ")
slices = int(input("How many slices do you want? "))

print("Hi " + name + "!")
print(f"That's {slices * 3} dollars.")

if slices > 8:
    print("You must be hungry.")
