local music = { songs = 0 }

function music.play()
  music.songs = music.songs + 1
  print("La la la")
end

return music -- what other files get
