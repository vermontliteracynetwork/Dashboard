# The concept order for the Math Curriculum directory (Build Queue 779).
#
# Headers run from easiest to hardest. Each header holds topics, also easy to
# hard. Each topic lists the Common Core standards whose lessons belong in it,
# and optional strategies: a lesson goes under a strategy when its title (or
# its section title) contains one of the strategy's words. Grade levels are
# never shown as an order; they only appear inside the resource link names
# (B_G5, IM_G4, B_INT).
#
# Reviewed by Claudia and Beth 2026-12-01 (volume beside area, 3D shapes,
# story problems and multiplication word problems before the multi-digit
# methods, decimals after geometry, 6th grade topics in a last band).
#
# Standard codes are written without the cluster letter (4.NF.1, not 4.NF.A.1),
# which is how both publishers print them. A code with a letter part
# (5.NBT.7, 6.RP.3c) matches its own topic first, then its parent code.

def T(id, title, std, kw=(), strategies=()):
    return {"id": id, "title": title, "std": list(std), "kw": list(kw), "strategies": [{"id": a, "title": b, "words": list(c)} for a, b, c in strategies]}

HEADERS = [
  {"id": "count", "title": "Number sense and counting", "topics": [
    T("count-20", "Counting and quantities to 20", ["K.CC.4", "K.CC.5", "K.CC.6", "K.CC.7", "K.CC.3"], ["count", "how many", "dots", "numeral"]),
    T("break-apart-10", "Breaking apart numbers to 10", ["K.OA.3", "K.OA.4", "K.OA.1"], ["break apart", "partner", "bond", "make 10"]),
    T("count-100", "Counting to 100 and skip counting", ["K.CC.1", "K.CC.2", "1.NBT.1", "2.NBT.2"], ["count", "skip", "hundred chart", "sequence"]),
    T("pv-tens", "Tens, ones and hundreds, and comparing numbers to 1,000", ["1.NBT.2", "2.NBT.1", "2.NBT.3", "1.NBT.3", "2.NBT.4"], ["tens", "ones", "hundred", "place value", "compare", "expanded"]),
  ]},
  {"id": "measure-1", "title": "Measuring length, liquid volume and mass", "topics": [
    T("length", "Measuring and estimating length", ["1.MD.1", "1.MD.2", "2.MD.1", "2.MD.2", "2.MD.3", "2.MD.4", "2.MD.5", "2.MD.6"], ["length", "measur", "inch", "centimeter", "ruler", "long", "tall"]),
    T("mass-volume", "Liquid volume and mass", ["3.MD.2"], ["liquid", "mass", "liter", "gram", "volume", "weigh"]),
  ]},
  {"id": "addsub-facts", "title": "Addition and subtraction facts", "topics": [
    T("equal-sign", "What the equal sign means", ["1.OA.7"], ["equal sign", "true", "false", "balance"]),
    T("add-facts", "Addition facts to 20", ["K.OA.5", "1.OA.3", "1.OA.6", "2.OA.2"], ["addition", "add", "sum", "fact"], [
      ("make-ten", "Make ten and base 10 pairs", ["make ten", "make 10", "making ten", "ten & more", "ten and more", "ten-frame", "ten frame", "number rack", "pairs that make"]),
      ("doubles", "Doubles and near doubles", ["double"]),
    ]),
    T("sub-facts", "Subtraction facts to 20", ["1.OA.4", "1.OA.8"], ["subtract", "take away", "difference", "missing"], [
      ("think-add", "Think addition", ["think addition", "relationship", "fact famil", "missing addend", "related"]),
      ("take-from-ten", "Take from ten", ["take from ten", "take from 10", "back to ten"]),
    ]),
    T("fact-patterns", "Patterns in the addition table", ["3.OA.9"], ["pattern", "table", "even", "odd"]),
  ]},
  {"id": "addsub-multi", "title": "Adding and subtracting bigger numbers", "topics": [
    T("addsub-100", "Adding and subtracting within 100", ["1.NBT.4", "1.NBT.5", "1.NBT.6", "2.NBT.5", "2.NBT.6", "2.NBT.8", "2.NBT.9"], ["add", "subtract", "two-digit", "100"]),
    T("round", "Rounding to the nearest 10 and 100 and estimating", ["3.NBT.1"], ["round", "estimat", "nearest"]),
    T("addsub-1000", "Adding and subtracting within 1,000", ["2.NBT.7", "3.NBT.2"], ["add", "subtract", "three-digit", "1,000"], [
      ("pv-sketch", "Place value sketches and base ten pieces", ["quick sketch", "base ten", "pieces", "sketch"]),
      ("number-line-jumps", "Number line jumps", ["number line", "jump", "open number line"]),
      ("regroup", "Regrouping and the standard way", ["regroup", "algorithm", "standard"]),
    ]),
    T("addsub-million", "Adding and subtracting to a million", ["4.NBT.4"], ["add", "subtract", "algorithm", "multi-digit"]),
  ]},
  {"id": "addsub-problems", "title": "Addition and subtraction story problems", "topics": [
    T("addsub-story", "One step story problems", ["K.OA.2", "1.OA.1", "1.OA.2", "2.OA.1"], ["story", "problem", "situation"], [
      ("change", "Adding to and taking from", ["add to", "take from", "adding to", "taking from"]),
      ("part-whole", "Putting together and taking apart (part and whole)", ["put together", "take apart", "part", "whole", "number bond"]),
      ("compare", "Comparing (how many more, how many fewer)", ["compar", "more than", "fewer than", "how many more"]),
    ]),
    T("two-step", "Two step story problems", ["3.OA.8"], ["two-step", "two step", "story", "problem"], [
      ("bar-model", "Bar models and drawings", ["bar model", "tape", "diagram", "drawing"]),
    ]),
  ]},
  {"id": "time-money", "title": "Time and money", "topics": [
    T("time", "Telling time and elapsed time", ["1.MD.3", "2.MD.7", "3.MD.1"], ["time", "clock", "minute", "hour", "elapsed"]),
    T("money", "Identifying and counting money", ["2.MD.8"], ["money", "coin", "cent", "dollar", "quarter", "dime", "nickel", "penn"]),
  ]},
  {"id": "muldiv-facts", "title": "Multiplication and division facts", "topics": [
    T("mult-meaning", "What multiplication means", ["2.OA.3", "2.OA.4", "3.OA.1"], ["multipl", "group", "array", "times"], [
      ("equal-groups", "Equal groups and skip counting", ["equal group", "skip count", "groups of"]),
      ("arrays", "Arrays", ["array"]),
    ]),
    T("div-meaning", "What division means: sharing and grouping", ["3.OA.2", "3.OA.6"], ["divi", "shar", "group", "quotient"]),
    T("mult-props", "Properties and strategies for facts", ["3.OA.5"], ["propert", "strateg", "doubl", "break apart"], [
      ("doubling", "Doubling and halving", ["doubl", "halv"]),
      ("break-apart", "Break apart (distributive)", ["break apart", "distributive", "split"]),
    ]),
    T("times-tens", "Multiplying by 10, 20, 30 and more", ["3.NBT.3"], ["multiples of 10", "tens", "times ten", "10"]),
    T("md-story-100", "Multiplication and division story problems within 100", ["3.OA.3"], ["story", "problem", "situation"], [
      ("eq-groups-problems", "Equal groups problems", ["equal groups problem", "equal group"]),
      ("share-group", "Sharing and grouping problems", ["sharing", "grouping"]),
    ]),
    T("mult-fluency", "Fact fluency within 100", ["3.OA.7", "3.OA.4"], ["fact", "fluen", "flashcard", "triangle"], [
      ("fact-triangles", "Fact family triangles and helper facts", ["fact family triangle", "fact family", "helper fact", "nines", "fives"]),
    ]),
  ]},
  {"id": "shapes", "title": "Shapes and their attributes", "topics": [
    T("shapes-2d", "Naming and sorting 2D shapes", ["K.G.2", "1.G.1", "2.G.1", "3.G.1"], ["shape", "quadrilateral", "polygon", "attribute", "sort"]),
    T("shapes-3d", "Naming and sorting 3D shapes (solids)", ["K.G.3", "K.G.4", "1.G.2"], ["3d", "three-dimensional", "solid", "cube", "prism", "pyramid", "cylinder", "sphere"]),
    T("partition", "Splitting shapes into equal parts", ["1.G.3", "2.G.2", "2.G.3", "3.G.2"], ["equal part", "partition", "halves", "thirds", "fourths", "share"]),
  ]},
  {"id": "fractions-1", "title": "Fractions as numbers", "topics": [
    T("unit-fractions", "What a fraction is", ["3.NF.1"], ["fraction", "unit fraction", "equal part", "whole"]),
    T("frac-numberline", "Fractions on a number line", ["3.NF.2", "3.NF.2a", "3.NF.2b"], ["number line"]),
    T("frac-equiv-3", "Equal fractions and fractions equal to whole numbers", ["3.NF.3", "3.NF.3a", "3.NF.3b", "3.NF.3c"], ["equivalent", "equal", "whole number"]),
    T("frac-compare-3", "Comparing fractions with the same top or bottom number", ["3.NF.3d"], ["compar", "greater", "less"]),
  ]},
  {"id": "data-1", "title": "Graphs and line plots", "topics": [
    T("graphs", "Picture graphs and bar graphs", ["1.MD.4", "2.MD.10", "3.MD.3"], ["graph", "picture", "bar", "data", "survey", "chart", "table"]),
    T("line-plots", "Measuring and making line plots", ["2.MD.9", "3.MD.4"], ["line plot", "data", "measur"]),
  ]},
  {"id": "area-perimeter", "title": "Area and perimeter", "topics": [
    T("area-meaning", "What area means: covering with squares", ["3.MD.5", "3.MD.6"], ["area", "square unit", "cover", "tile"], [
      ("tiling", "Tiling with square units", ["tile", "square unit", "grid"]),
    ]),
    T("area-mult", "Area and multiplication, area of combined rectangles", ["3.MD.7", "3.MD.7a", "3.MD.7b", "3.MD.7c", "3.MD.7d"], ["area", "rectangle", "multipl"], [
      ("combined", "Combined shapes", ["decompos", "combined", "composed", "figure"]),
    ]),
    T("perimeter", "Perimeter", ["3.MD.8"], ["perimeter", "fence", "around"]),
    T("area-perim-formulas", "Area and perimeter formulas", ["4.MD.3"], ["area", "perimeter", "formula"]),
  ]},
  {"id": "volume", "title": "Volume", "topics": [
    T("volume-meaning", "What volume means: counting unit cubes", ["5.MD.3", "5.MD.3a", "5.MD.3b", "5.MD.4"], ["volume", "cube", "unit cube", "pack", "box"]),
    T("volume-formulas", "Volume formulas and combined shapes", ["5.MD.5", "5.MD.5a", "5.MD.5b", "5.MD.5c"], ["volume", "formula", "prism"]),
  ]},
  {"id": "pv-big", "title": "Place value and big numbers", "topics": [
    T("pv-million", "Reading, writing and comparing numbers to a million", ["4.NBT.2"], ["read", "write", "compar", "million", "thousand", "expanded"]),
    T("pv-ten-times", "Place value patterns: ten times more, ten times less", ["4.NBT.1"], ["ten times", "10 times", "place value"]),
    T("round-big", "Rounding big numbers", ["4.NBT.3"], ["round", "estimat"]),
  ]},
  {"id": "muldiv-problems", "title": "Multiplication story problems, factors and patterns", "topics": [
    T("mult-compare", "Multiplication as comparing (times as many)", ["4.OA.1", "4.OA.2"], ["times as many", "compar", "as much"]),
    T("md-story", "Multi-step story problems with a letter for the unknown", ["4.OA.3"], ["multi-step", "story", "problem", "remainder", "unknown"]),
    T("factors", "Factors, multiples, prime and composite", ["4.OA.4", "6.NS.4"], ["factor", "multiple", "prime", "composite"]),
    T("patterns", "Number and shape patterns", ["4.OA.5"], ["pattern", "rule", "sequence"]),
  ]},
  {"id": "muldiv-multi", "title": "Multiplying and dividing bigger numbers", "topics": [
    T("mult-multi", "Multiplying multi-digit numbers", ["4.NBT.5"], ["multipl", "product", "times"], [
      ("area-model", "Area models and partial products", ["area model", "partial product", "rectangle", "array", "box method"]),
    ]),
    T("div-multi", "Dividing with remainders", ["4.NBT.6"], ["divi", "quotient", "remainder"], [
      ("partial-quotients", "Partial quotients and the scaffold method", ["partial quotient", "scaffold"]),
      ("div-area", "Area models for division", ["area model", "division array", "sketch"]),
    ]),
    T("mult-standard", "Multiplying with the standard method", ["5.NBT.5"], ["multipl", "algorithm", "standard"]),
    T("div-2digit", "Long division with 2 digit divisors", ["5.NBT.6"], ["divi", "quotient", "divisor"]),
    T("div-fluent", "Fluent long division", ["6.NS.2"], ["divi", "algorithm", "long division"]),
  ]},
  {"id": "expressions-5", "title": "Order of operations and expressions", "topics": [
    T("order-ops", "Order of operations with parentheses", ["5.OA.1"], ["order of operations", "parenthes", "bracket", "expression"]),
    T("write-expr", "Writing and reading expressions", ["5.OA.2"], ["expression", "write", "interpret"]),
    T("patterns-5", "Two number patterns and their rules", ["5.OA.3"], ["pattern", "rule", "pair"]),
  ]},
  {"id": "fractions-2", "title": "Equivalent and comparing fractions", "topics": [
    T("frac-equiv", "Equivalent fractions", ["4.NF.1"], ["equivalent", "equal"], [
      ("equiv-models", "Area models and fraction strips", ["area", "strip", "bar", "model", "rectangle", "circle"]),
      ("equiv-numberline", "Number lines", ["number line"]),
      ("equiv-multiply", "Multiplying the top and bottom by the same number", ["multipl", "generat", "rule"]),
    ]),
    T("frac-compare", "Comparing fractions with different denominators", ["4.NF.2"], ["compar", "greater", "less", "order"], [
      ("benchmark", "Benchmarks like one half", ["benchmark", "half", "1/2"]),
      ("common-denom", "Common denominators", ["common denominator", "same denominator"]),
    ]),
  ]},
  {"id": "fractions-3", "title": "Adding and subtracting fractions", "topics": [
    T("frac-addsub-like", "Adding and subtracting fractions and mixed numbers with like denominators", ["4.NF.3", "4.NF.3a", "4.NF.3b", "4.NF.3c", "4.NF.3d"], ["add", "subtract", "mixed number", "sum"]),
    T("frac-times-whole", "Multiplying a fraction by a whole number", ["4.NF.4", "4.NF.4a", "4.NF.4b", "4.NF.4c"], ["multipl", "whole number", "times"]),
    T("frac-addsub-unlike", "Adding and subtracting fractions with unlike denominators", ["5.NF.1"], ["unlike", "different denominator", "add", "subtract"], [
      ("unlike-models", "Models and drawings", ["model", "diagram", "number line", "area", "strip", "bar"]),
      ("unlike-common", "Finding a common denominator", ["common denominator", "equivalent", "multiples"]),
      ("unlike-mixed", "Mixed numbers", ["mixed number"]),
    ]),
    T("frac-story", "Fraction story problems and estimating", ["5.NF.2"], ["story", "problem", "estimat", "reasonable"]),
    T("line-plots-frac", "Line plots with fractions", ["4.MD.4", "5.MD.2"], ["line plot", "data"]),
  ]},
  {"id": "geometry", "title": "Lines, angles, symmetry and classifying shapes", "topics": [
    T("lines-angles", "Points, lines, rays and angles", ["4.G.1"], ["line", "ray", "point", "angle", "parallel", "perpendicular"]),
    T("symmetry", "Lines of symmetry", ["4.G.3"], ["symmetr"]),
    T("angle-measure", "Measuring, drawing and finding angles", ["4.MD.5", "4.MD.5a", "4.MD.5b", "4.MD.6", "4.MD.7"], ["angle", "degree", "protractor", "measur"]),
    T("classify-shapes", "Classifying triangles and quadrilaterals", ["4.G.2", "5.G.3", "5.G.4"], ["classif", "triangle", "quadrilateral", "hierarch", "sort"]),
  ]},
  {"id": "coordinate", "title": "The coordinate plane", "topics": [
    T("coord-1", "Graphing points in the first quadrant", ["5.G.1", "5.G.2"], ["coordinate", "graph", "point", "plot", "grid"]),
  ]},
  {"id": "decimals", "title": "Decimals and percents", "topics": [
    T("frac-tenths", "Tenths and hundredths as fractions (3/10 = 30/100)", ["4.NF.5"], ["tenth", "hundredth"]),
    T("dec-notation", "Tenths and hundredths as decimals, and comparing them", ["4.NF.6", "4.NF.7"], ["decimal", "tenth", "hundredth", "compar"], [
      ("dec-grids", "Grids and money", ["grid", "pieces", "cents", "dollar", "money"]),
    ]),
    T("dec-powers", "Powers of 10 and decimal place value", ["5.NBT.1", "5.NBT.2"], ["power", "ten times", "10", "place value", "exponent"]),
    T("dec-pv", "Reading, writing, comparing and rounding decimals to thousandths", ["5.NBT.3", "5.NBT.3a", "5.NBT.3b", "5.NBT.4"], ["decimal", "thousandth", "compar", "round", "read", "write"]),
    T("dec-ops", "Adding, subtracting, multiplying and dividing decimals", ["5.NBT.7"], ["decimal"], [
      ("dec-addsub", "Adding and subtracting decimals", ["add", "subtract", "sum", "difference"]),
      ("dec-mult", "Multiplying decimals", ["multipl", "product"]),
      ("dec-div", "Dividing decimals", ["divi", "quotient"]),
    ]),
    T("percent", "Percent means out of 100", ["6.RP.3c"], ["percent"]),
    T("dec-ops-6", "Fluent decimal operations", ["6.NS.3"], ["decimal"]),
  ]},
  {"id": "convert", "title": "Converting units and measurement story problems", "topics": [
    T("convert-units", "Converting units of measurement", ["4.MD.1", "5.MD.1"], ["convert", "unit", "inch", "feet", "meter", "pound", "ounce", "cup", "measur"]),
    T("measure-story", "Measurement story problems (distance, time, liquid, mass, money)", ["4.MD.2"], ["story", "problem", "distance", "time", "money"]),
  ]},
  {"id": "fractions-4", "title": "Multiplying and dividing fractions", "topics": [
    T("frac-as-division", "Fractions as division", ["5.NF.3"], ["divi", "shar", "fraction"]),
    T("frac-mult", "Multiplying fractions", ["5.NF.4", "5.NF.4a", "5.NF.4b", "5.NF.6"], ["multipl", "product", "of"], [
      ("frac-mult-area", "Area models", ["area", "rectangle", "model"]),
    ]),
    T("frac-scaling", "Multiplying as resizing (scaling)", ["5.NF.5", "5.NF.5a", "5.NF.5b"], ["scal", "resiz", "compar"]),
    T("frac-div-unit", "Dividing with unit fractions", ["5.NF.7", "5.NF.7a", "5.NF.7b", "5.NF.7c"], ["divi", "unit fraction"]),
    T("volume-frac", "Volume with fraction side lengths", ["6.G.2"], ["volume", "fraction"]),
    T("frac-div", "Dividing fractions by fractions", ["6.NS.1"], ["divi", "fraction"]),
  ]},
  {"id": "ratios", "band": "Beyond this year (6th grade)", "title": "Ratios, rates and percents", "topics": [
    T("ratio-unit", "Ratios and unit rates", ["6.RP.1", "6.RP.2", "6.RP.3b"], ["ratio", "rate", "per"]),
    T("ratio-tables", "Ratio tables, double number lines and graphs", ["6.RP.3", "6.RP.3a"], ["ratio", "table", "double number line", "equivalent"]),
    T("ratio-units", "Converting units with ratios", ["6.RP.3d"], ["convert", "unit"]),
  ]},
  {"id": "expressions-6", "band": "Beyond this year (6th grade)", "title": "Expressions and equations", "topics": [
    T("expr-6", "Expressions with variables and exponents", ["6.EE.1", "6.EE.2", "6.EE.2a", "6.EE.2b", "6.EE.2c"], ["expression", "exponent", "variable"]),
    T("equiv-expr", "Equivalent expressions", ["6.EE.3", "6.EE.4"], ["equivalent", "distributive"]),
    T("equations", "Solving one step equations", ["6.EE.5", "6.EE.6", "6.EE.7"], ["equation", "solve", "solution"]),
    T("inequalities", "Inequalities", ["6.EE.8"], ["inequalit"]),
    T("variables", "Two variables and their relationships", ["6.EE.9"], ["relationship", "variable", "depend"]),
  ]},
  {"id": "negatives", "band": "Beyond this year (6th grade)", "title": "Negative numbers and all four quadrants", "topics": [
    T("neg-meaning", "Positive and negative numbers in the real world", ["6.NS.5"], ["negative", "positive", "temperature", "elevation"]),
    T("neg-numberline", "Negative numbers on the number line, absolute value and ordering", ["6.NS.6", "6.NS.6a", "6.NS.6c", "6.NS.7", "6.NS.7a", "6.NS.7b", "6.NS.7c", "6.NS.7d"], ["number line", "absolute", "order", "compar"]),
    T("coord-4", "All four quadrants and distance", ["6.NS.6b", "6.NS.8", "6.G.3"], ["coordinate", "quadrant", "plane", "distance"]),
  ]},
  {"id": "geom-6", "band": "Beyond this year (6th grade)", "title": "Area of polygons and surface area", "topics": [
    T("area-polygons", "Area of triangles, parallelograms and other polygons", ["6.G.1"], ["area", "triangle", "parallelogram", "polygon"]),
    T("surface-area", "Nets and surface area", ["6.G.4"], ["net", "surface area", "polyhedr"]),
  ]},
  {"id": "stats", "band": "Beyond this year (6th grade)", "title": "Statistics", "topics": [
    T("stat-questions", "Statistical questions and distributions", ["6.SP.1", "6.SP.2", "6.SP.4"], ["statistical", "dot plot", "histogram", "distribution", "data"]),
    T("center-spread", "Mean, median and how spread out data is", ["6.SP.3", "6.SP.5"], ["mean", "median", "mad", "iqr", "center", "variab"]),
  ]},
]

# Her Math At A Glance (docs/math-curriculum/Math-At-A-Glance.pdf), with the
# repeated top block she called an error left out. "topic/strategy" points
# at one strategy only.
AT_A_GLANCE = [
  {"month": "September", "items": [
    {"title": "Place value as multiples of 10", "topics": ["pv-ten-times", "dec-powers"]},
    {"title": "Addition and subtraction from thousandths to millions", "topics": ["pv-million", "addsub-million", "dec-pv", "dec-ops/dec-addsub"]},
  ]},
  {"month": "October", "items": [
    {"title": "Classifying 2D and 3D shapes", "topics": ["shapes-2d", "shapes-3d", "lines-angles", "classify-shapes"]},
    {"title": "Graphing on a coordinate plane", "topics": ["coord-1", "patterns-5"]},
    {"title": "Estimate and measure length", "topics": ["length", "line-plots"]},
    {"title": "Estimate and measure angles", "topics": ["angle-measure"]},
  ]},
  {"month": "November", "items": [
    {"title": "Area, perimeter, and volume", "topics": ["area-mult", "perimeter", "area-perim-formulas", "volume-meaning", "volume-formulas"]},
  ]},
  {"month": "December", "items": [
    {"title": "Area, perimeter, and volume", "topics": ["area-mult", "perimeter", "area-perim-formulas", "volume-meaning", "volume-formulas"]},
    {"title": "Converting units of measurement", "topics": ["convert-units", "measure-story"]},
  ]},
  {"month": "January", "items": [
    {"title": "Represent and interpret data using graphs, number lines, and charts", "topics": ["graphs", "line-plots", "line-plots-frac"]},
  ]},
  {"month": "February", "items": [
    {"title": "Relating decimals, fractions, and percentages", "topics": ["frac-tenths", "dec-notation", "dec-pv", "frac-equiv", "frac-as-division", "percent"]},
  ]},
  {"month": "March", "items": [
    {"title": "Add and subtract fractions with unlike denominators", "topics": ["frac-addsub-like", "frac-addsub-unlike", "frac-story"]},
  ]},
  {"month": "April", "items": [
    {"title": "Multiplying and dividing fractions", "topics": ["frac-times-whole", "frac-as-division", "frac-mult", "frac-scaling", "frac-div-unit"]},
  ]},
  {"month": "May", "items": [
    {"title": "Multi-step equations and order of operations", "topics": ["order-ops", "write-expr", "md-story"]},
  ]},
  {"month": "June", "items": [
    {"title": "Multi-step equations and order of operations", "topics": ["order-ops", "write-expr", "md-story", "equations"]},
  ]},
]

# Bridges Intervention modules whose sessions and introduction table print no
# standard codes: the standards their sessions teach, read from the session
# titles and goals. Key: (volume, module).
INTERVENTION_STD = {
  (1, 1): ["K.CC.4", "K.CC.5"], (1, 5): ["1.NBT.2"],
  (2, 10): ["1.OA.6"],
  (4, 1): ["K.OA.2"], (4, 2): ["1.OA.1"], (4, 3): ["1.OA.1"], (4, 4): ["1.OA.1"], (4, 5): ["1.OA.1"],
  (4, 6): ["1.OA.1"], (4, 7): ["2.OA.1"], (4, 8): ["2.OA.1"], (4, 9): ["3.OA.8"],
  (5, 10): ["3.OA.7"],
  (6, 10): ["4.NBT.6"], (6, 11): ["4.NBT.6"], (6, 12): ["4.NBT.6"],
  (7, 1): ["3.OA.3"],
  (8, 10): ["4.NF.3"], (8, 11): ["5.NF.1"], (8, 12): ["5.NF.1"], (8, 13): ["5.NF.2"],
}

# IM Grade 6 has no loose teacher guide PDFs in her Drive (only zips), so its
# lessons come from the Grade 6 scope and sequence, which lists lessons but
# not their standards. Each section's standard, from IM's own section goals.
# Key: (unit, section letter).
IM6_SECTION_STD = {
  (1, 'A'): ["6.G.1"], (1, 'B'): ["6.G.1"], (1, 'C'): ["6.G.1"], (1, 'D'): ["6.G.4"], (1, 'E'): ["6.EE.1"], (1, 'F'): ["6.G.4"],
  (2, 'A'): ["6.RP.1"], (2, 'B'): ["6.RP.3a"], (2, 'C'): ["6.RP.3a"], (2, 'D'): ["6.RP.3"], (2, 'E'): ["6.RP.3"], (2, 'F'): ["6.RP.3"],
  (3, 'A'): ["6.RP.3d"], (3, 'B'): ["6.RP.2"], (3, 'C'): ["6.RP.3c"], (3, 'D'): ["6.RP.3"],
  (4, 'A'): ["6.NS.1"], (4, 'B'): ["6.NS.1"], (4, 'C'): ["6.NS.1"], (4, 'D'): ["6.G.2"], (4, 'E'): ["6.NS.1"],
  (5, 'A'): ["6.NS.3"], (5, 'B'): ["6.NS.3"], (5, 'C'): ["6.NS.2"], (5, 'D'): ["6.NS.3"],
  (6, 'A'): ["6.EE.7"], (6, 'B'): ["6.EE.3"], (6, 'C'): ["6.EE.1"], (6, 'D'): ["6.EE.9"], (6, 'E'): ["6.EE.9"],
  (7, 'A'): ["6.NS.7"], (7, 'B'): ["6.EE.8"], (7, 'C'): ["6.NS.8"], (7, 'D'): ["6.NS.4"], (7, 'E'): ["6.NS.7"],
  (8, 'A'): ["6.SP.1"], (8, 'B'): ["6.SP.4"], (8, 'C'): ["6.SP.3"], (8, 'D'): ["6.SP.5"], (8, 'E'): ["6.SP.5"],
  (9, 'A'): ["6.RP.3"], (9, 'B'): ["6.RP.3"], (9, 'C'): ["6.G.4"],
}

# Topics the placement assessment (Build Queue 780) draws from, with the
# grade level each one belongs to. Their order inside a grade follows the
# concept order above; together they give each item a difficulty number
# (grade + position in that grade), like a grade equivalent score.
PLACEMENT_TOPICS = [
  {"id": t, "grade": g} for g, ids in [
    (3, ["addsub-1000", "round", "two-step", "time", "mult-meaning", "div-meaning", "md-story-100",
         "unit-fractions", "frac-numberline", "frac-equiv-3", "frac-compare-3", "graphs", "mass-volume", "area-meaning", "area-mult", "perimeter"]),
    (4, ["addsub-million", "pv-million", "pv-ten-times", "round-big", "mult-compare", "md-story", "factors", "patterns",
         "mult-multi", "div-multi", "frac-equiv", "frac-compare", "frac-addsub-like", "frac-times-whole",
         "lines-angles", "symmetry", "angle-measure", "frac-tenths", "dec-notation", "convert-units", "measure-story", "area-perim-formulas", "line-plots-frac"]),
    (5, ["volume-meaning", "volume-formulas", "mult-standard", "div-2digit", "order-ops", "write-expr", "patterns-5",
         "frac-addsub-unlike", "frac-story", "classify-shapes", "coord-1", "dec-powers", "dec-pv", "dec-ops",
         "frac-as-division", "frac-mult", "frac-scaling", "frac-div-unit"]),
  ] for t in ids
]
