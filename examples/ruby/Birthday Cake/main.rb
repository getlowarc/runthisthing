# gets waits for you to type in the console
print "What's your name? "
name = gets.chomp # takes the Enter off the end

print "How old are you? "
age = gets.to_i # turns it into a number

puts "Happy birthday #{name}!"
puts " " + "i" * age
puts " " + "=" * age

3.times do |i|
  puts "Hip hip #{i + 1}..."
  sleep 0.5
end
puts "Hooray!"
