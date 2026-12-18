-- people.name is the username. The nickname is what people see, and it's empty until they pick one
ALTER TABLE people ADD COLUMN nick TEXT NOT NULL DEFAULT '' CHECK (length(nick) <= 30);
