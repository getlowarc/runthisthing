total = 0

with open("scores.txt") as file:
    for line in file:
        name, score = line.strip().split(",")
        print(name, "got", score)
        total += int(score)

# you can write files too, but they go away when it stops
with open("total.txt", "w") as file:
    file.write(f"All together: {total}")

print(open("total.txt").read())
