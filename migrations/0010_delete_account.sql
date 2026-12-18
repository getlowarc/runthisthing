-- Deleting an account takes the profile and everything hanging off it too
CREATE TRIGGER delete_person AFTER DELETE ON "user" BEGIN
  DELETE FROM people WHERE id = old.id;
END;
