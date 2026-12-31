class Bread
  attr_reader :name

  def initialize(kind)
    @name = "#{kind} bread"
  end
end
