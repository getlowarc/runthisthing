count = Hash.new(0) # everything starts at 0

File.foreach("poem.txt") do |line|
  puts line
  line.downcase.scan(/\w+/) { |word| count[word] += 1 }
end

puts
count.sort_by { |word, times| -times }.first(3).each do |word, times|
  puts "#{word}: #{times} times"
end
