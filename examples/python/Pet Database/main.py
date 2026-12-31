import sqlite3

db = sqlite3.connect(":memory:")
db.executescript(open("pets.sql").read())

# the ? gets filled in with what's in the list
for name, age in db.execute("SELECT name, age FROM pets WHERE age > ? ORDER BY age", [3]):
    print(name, "is", age)

db.execute("INSERT INTO pets VALUES (?, ?)", ["Waffles", 1])
count = db.execute("SELECT count(*) FROM pets").fetchone()[0]
print("There are", count, "pets now.")
