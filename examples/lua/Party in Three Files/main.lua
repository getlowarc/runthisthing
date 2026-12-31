-- Use other files by name, without the .lua. A dot goes into a folder
local music = require("music")
local Guest = require("people.guest")

music.play()
Guest.new("Mia"):dance()
Guest.new("Otto"):dance()
print("Songs played: " .. music.songs)
