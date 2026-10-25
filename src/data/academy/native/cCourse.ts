import type { AcademyCourse } from "../types";
import { nativeLesson, type NativeModule } from "./lessonFactory";
import { resourcesFor } from "../resources";
import { cProjects } from "./projects";
const modules: NativeModule[] = [
  {
    id: "introduction",
    title: "Introduction to C",
    topics: [
      "Basics",
      "What is C?",
      "History of C",
      "Applications",
      "Compiler",
      "GCC",
      "First C program",
      "main()",
      "Compilation process",
      "Header files",
      "Comments",
      "Syntax",
    ],
    explanation:
      "C is a compiled systems language developed by Dennis Ritchie at Bell Labs in the early 1970s alongside Unix. It is used in operating systems, embedded firmware, libraries and performance-sensitive infrastructure. A source file is not itself an executable: preprocessing expands includes/macros, compilation checks the language and produces assembly, assembly produces object code, and linking resolves library symbols. Headers declare interfaces; including stdio.h does not paste the implementation of printf into your program.",
    why: "Understanding the build stages helps you distinguish a syntax error, a missing declaration, a linker error and a runtime failure rather than treating every diagnostic as the same problem.",
    analogy:
      "A source file is a recipe; a compiler prepares machine instructions, while a linker brings the prepared components together.",
    code: '#include <stdio.h>\n\n/* A complete hosted C program. */\nint main(void) {\n    printf("Hello, World!\\n");\n    return 0;\n}',
    output: "Hello, World!",
    notes: [
      "Save as hello.c. Build with gcc -std=c17 -Wall -Wextra -Wpedantic hello.c -o hello; run the resulting executable only in your own trusted development environment.",
      "main(void) takes no arguments; int is its exit-status type. Statements usually end with a semicolon and braces group a block.",
      "Use // or /* ... */ comments to explain intent. A successful compile does not prove memory safety or correct behavior.",
    ],
    mistakes: [
      "Naming a C file .cpp and accidentally compiling a different language.",
      "Confusing the printed output with the integer exit status.",
    ],
    exercise:
      "Change the message, print a second line, then deliberately remove a semicolon and identify which build stage reports the error.",
    quiz: [
      "Which stage resolves a reference to printf in the compiled objects?",
      ["Preprocessing", "Linking", "Editing", "Running main"],
      1,
      "Linking resolves references between object files and libraries.",
    ],
    interview: [
      "How does a compiler differ from a linker?",
      "Why does main return int?",
    ],
    useCase:
      "Build a tiny diagnostic utility for a device or a command-line tool.",
  },
  {
    id: "types",
    title: "Variables and Data Types",
    topics: [
      "Variables",
      "Constants",
      "int",
      "char",
      "float",
      "double",
      "short",
      "long",
      "signed",
      "unsigned",
      "sizeof",
      "Type conversion",
      "Type casting",
    ],
    explanation:
      "A variable names an object with a type and storage duration. Integer types represent bounded whole numbers, floating types approximate real values, and char stores a character-sized integer. const restricts modification through that declaration. Type widths are implementation-dependent: sizeof reports bytes using size_t, not a universal fixed size. Arithmetic conversions can change signedness or precision. Integer division truncates toward zero; casting before division changes the operation to floating-point.",
    why: "Many numerical bugs are conversion or range bugs. Choosing a type from the domain and checking boundaries is more reliable than memorizing a platform’s current byte sizes.",
    analogy:
      "Types are containers with different capacities and rules; pouring a larger value into a smaller container can lose information.",
    code: '#include <stdio.h>\n#include <limits.h>\nint main(void) {\n    const int count = 3;\n    short small = 2;\n    long distance = 1000L;\n    unsigned int flags = 5U;\n    signed char change = -1;\n    float rate = 0.5f;\n    double average = (double)7 / count;\n    char grade = \'A\';\n    printf("%d %ld %u %d %c %.1f %.2f\\n", small, distance, flags, change, grade, rate, average);\n    printf("count=%d\\n", count);\n    return 0;\n}',
    output: "2 1000 5 -1 A 0.5 2.33\ncount=3",
    notes: [
      "sizeof(int) is portable syntax; print its result with %zu. CHAR_BIT states the bits in a byte, and limits.h supplies integer limits. Do not assume int is always 32 bits.",
      "Signed overflow has undefined behavior. Unsigned arithmetic wraps modulo its range, which is useful for masks but can hide accidental underflow.",
      "A cast requests a conversion; it does not validate that the value fits. Use explicit range checks before narrowing input or converting floating values to integers.",
    ],
    mistakes: [
      "Using %d for a long or size_t value.",
      "Expecting 7 / 3 to produce a floating value before assigning it to double.",
    ],
    exercise:
      "Compute an average both with and without a cast. Add sizeof checks on your compiler and explain why their exact numeric results are not universal.",
    quiz: [
      "What is the portable format for sizeof(int)?",
      ["%d", "%f", "%zu", "%c"],
      2,
      "sizeof returns size_t; %zu prints that unsigned size type.",
    ],
    interview: [
      "What changes when a signed value is compared with an unsigned value?",
      "Does const imply compile-time evaluation in C?",
    ],
    useCase:
      "Represent counters, byte flags, sensor measurements and currency stored in integer minor units.",
  },
  {
    id: "io",
    title: "Safe Input and Output",
    topics: [
      "Input and Output",
      "printf",
      "scanf",
      "format specifiers",
      "escape sequences",
      "getchar",
      "putchar",
      "fgets",
      "safe input handling",
    ],
    explanation:
      "Formatted output interprets conversion specifiers according to the argument types. Input must be treated as potentially missing, malformed or too long. scanf returns the number of successful assignments; pass an address for a destination object and bound character reads. fgets reads at most capacity minus one characters, retains a newline when it fits, and adds a null terminator on success. Reading an entire line and parsing it is often easier to recover from than mixing token input with line input.",
    why: "Unchecked input can leave uninitialized values, overflow a buffer or make a retry loop read the same bad token forever.",
    analogy:
      "An input buffer is a mailbox with a capacity; check whether a letter arrived and whether the whole message fit.",
    code: "#include <stdio.h>\n#include <stdlib.h>\n#include <errno.h>\nint main(void) {\n    char line[64];\n    if (!fgets(line, sizeof line, stdin)) return 1;\n    char *end;\n    errno = 0;\n    long value = strtol(line, &end, 10);\n    if (errno || end == line || (*end != '\\n' && *end != '\\0')) {\n        fputs(\"Invalid integer\\n\", stderr);\n        return 1;\n    }\n    printf(\"Value: %ld\\n\", value);\n    putchar('!');\n    putchar('\\n');\n    return 0;\n}",
    input: "42\n",
    output: "Value: 42\n!",
    notes: [
      'Check scanf("%d", &n) == 1 before using n. For a char array of 20 bytes, %19s leaves space for the terminator but still stops at whitespace. Never use gets.',
      "getchar returns int so it can represent both every unsigned-char value and EOF. Check EOF before converting the result to char.",
      "For production line input, detect an overlong line and consume/reject its remainder; validate domain-specific bounds after parsing. Escape sequences such as \\n and \\t represent control characters.",
    ],
    mistakes: [
      "Forgetting & when scanf needs an object address.",
      "Using user-controlled text as the printf format string.",
    ],
    exercise:
      "Reject values outside 0–100 and test an empty line, nonnumeric input, trailing junk and EOF. Explain how you would recover from a line longer than the buffer.",
    quiz: [
      'What must you check after scanf("%d", &n)?',
      [
        "n is automatically valid",
        "The return value equals 1",
        "The buffer is infinite",
        "printf succeeds",
      ],
      1,
      "Only a successful assignment gives n a usable newly read value.",
    ],
    interview: [
      "Why does getchar return int?",
      "How do you detect a partial line from fgets?",
    ],
    useCase:
      "Parse CLI options or device input without trusting formatting or length.",
  },
  {
    id: "operators",
    title: "Operators, Precedence and Bitwise Reasoning",
    topics: [
      "Operators",
      "arithmetic",
      "relational",
      "logical",
      "assignment",
      "bitwise",
      "increment/decrement",
      "conditional operator",
      "precedence",
      "associativity",
    ],
    explanation:
      "Operators combine values, compare them or change state. Logical && and || short-circuit and produce an int truth value; bitwise &, | and ^ operate on individual bits. Precedence determines grouping and associativity resolves grouping among equal-precedence operators, but neither gives a general left-to-right evaluation order. Avoid multiple unsequenced changes to the same scalar. Parentheses should clarify intent instead of relying on a memorized precedence table.",
    why: "Correct grouping and deliberate evaluation are essential for conditions, integer arithmetic and compact device flags.",
    analogy:
      "Logical operators ask yes/no questions; bitwise operators inspect switches on a control panel.",
    code: '#include <stdio.h>\nint main(void) {\n    unsigned int flags = 5U;\n    unsigned int enabled = flags | 2U;\n    int a = 7, b = 3;\n    int larger = a > b ? a : b;\n    int safe = b != 0 && a / b > 1;\n    a += 1;\n    printf("%d %d %d %u %u\\n", a, larger, safe, enabled, flags & 1U);\n    return 0;\n}',
    output: "8 7 1 7 1",
    notes: [
      "Use unsigned values for bit shifts. Shifting by a negative amount or by at least the type width is invalid; signed left shifts add more restrictions.",
      "Prefix ++x yields the new value; postfix x++ yields the previous value while scheduling the increment. Prefer separate statements when side effects could interact.",
      "Integer remainder is useful for divisibility. Check division by zero and the exceptional minimum-integer divided by -1 case before performing division.",
    ],
    mistakes: [
      "Using = instead of == in a condition.",
      "Assuming i++ + ++i has a useful portable meaning.",
    ],
    exercise:
      "Implement helpers to set, clear and test one flag bit. Then explain the different results of 6 & 3 and 6 && 3.",
    quiz: [
      "Which operator short-circuits?",
      ["&", "|", "&&", "^"],
      2,
      "&& does not evaluate the right operand when the left operand is false.",
    ],
    interview: [
      "How does precedence differ from evaluation order?",
      "Why use unsigned types for bit masks?",
    ],
    useCase: "Implement permission masks and safe precondition checks.",
  },
  {
    id: "conditions",
    title: "Branching with if and switch",
    topics: [
      "Conditions",
      "if",
      "if-else",
      "else-if",
      "nested if",
      "switch",
      "ternary operator",
    ],
    explanation:
      "if evaluates a scalar condition and executes one branch. An else belongs to the nearest unmatched if, so braces are especially useful for nested decisions. An else-if chain represents ordered alternatives; put narrower conditions before broader ones. switch compares an integer expression with constant case labels. A break normally ends a case; fallthrough should be intentional and documented. A ternary expression chooses a value, while statements are clearer for multi-step work.",
    why: "Explicit branch coverage makes edge cases visible and prevents overlapping rules from silently selecting the wrong outcome.",
    analogy:
      "A decision tree sends a case along one path; a switch is a labeled set of doors selected by a code.",
    code: '#include <stdio.h>\nint main(void) {\n    int score = 72;\n    char grade;\n    if (score >= 80) grade = \'A\';\n    else if (score >= 60) grade = \'B\';\n    else grade = \'C\';\n    switch (grade) {\n        case \'A\': puts("Excellent"); break;\n        case \'B\': puts("Pass"); break;\n        default: puts("Keep practicing");\n    }\n    printf("%s\\n", score >= 60 ? "eligible" : "review");\n    return 0;\n}',
    output: "Pass\neligible",
    notes: [
      "Test exactly on each boundary as well as just below and above it. Validate the score range separately from grade selection.",
      "Use braces when adding statements to a branch; indentation alone does not change C scope.",
      "Case labels are integer constant expressions, not runtime strings. Use strcmp or another appropriate structure to compare text.",
    ],
    mistakes: [
      "Forgetting break and accidentally running the next case.",
      "Putting a broad condition before a narrower else-if condition.",
    ],
    exercise:
      "Add a distinction between invalid scores, passing scores and a special award for scores of at least 95. Write a boundary test table.",
    quiz: [
      "Which case executes if no case matches?",
      ["Every case", "The first case", "default, when supplied", "main again"],
      2,
      "default is the optional fallback label.",
    ],
    interview: [
      "When would a switch be clearer than nested if statements?",
      "How do you make deliberate fallthrough obvious?",
    ],
    useCase:
      "Implement menu commands, validation rules and simple state machines.",
  },
  {
    id: "loops",
    title: "for, while and do-while Loops",
    topics: [
      "Loops",
      "for",
      "while",
      "do-while",
      "nested loops",
      "break",
      "continue",
    ],
    explanation:
      "A for loop groups initialization, condition and update; a while loop tests before each iteration, and a do-while tests after its body, guaranteeing one visit. A loop needs an invariant describing what remains true and a progress argument explaining termination. break exits the nearest loop; continue advances to the next iteration according to that loop’s rules. Nested loops multiply the work when each loop traverses an independent range.",
    why: "Most array, string and algorithm operations are repeated work. Invariants help prove the result and catch off-by-one mistakes.",
    analogy:
      "A loop is a checklist repeated for each item; an invariant records what you have already checked.",
    code: '#include <stdio.h>\nint main(void) {\n    int sum = 0;\n    for (int i = 1; i <= 5; ++i) {\n        if (i == 3) continue;\n        sum += i;\n    }\n    int count = 2;\n    while (count > 0) --count;\n    do { ++count; } while (count < 1);\n    printf("sum=%d count=%d\\n", sum, count);\n    return 0;\n}',
    output: "sum=12 count=1",
    notes: [
      "Use [0, length) bounds for zero-indexed arrays. For unsigned countdowns, i >= 0 never becomes false.",
      "A while-continue path must still make progress; unlike a for loop, there is no separate update expression that automatically runs.",
      "Do not assume every nested loop is quadratic: count how often each body actually executes, including early exits and dependent ranges.",
    ],
    mistakes: [
      "Using <= length to visit a zero-indexed array.",
      "Failing to update the condition variable on a continue path.",
    ],
    exercise:
      "Print a multiplication grid with nested loops, then write a sentinel-input loop that stops at EOF or a chosen value.",
    quiz: [
      "Which loop necessarily executes its body once?",
      ["for", "while", "do-while", "All loops"],
      2,
      "The do-while condition is checked after the body.",
    ],
    interview: [
      "What invariant proves a running-sum loop correct?",
      "Does break exit all nested loops?",
    ],
    useCase: "Scan measurements, traverse records and process streaming input.",
  },
  {
    id: "functions",
    title: "Functions, Scope and Recursion",
    topics: [
      "Functions",
      "declarations",
      "definitions",
      "parameters",
      "return values",
      "prototypes",
      "recursion",
      "scope",
      "pass by value",
      "passing addresses",
    ],
    explanation:
      "A function prototype declares a return type and parameter types; a definition supplies the body. C passes arguments by value, including pointer values. Changing a copied integer does not change the caller’s integer, but dereferencing a pointer to that integer can modify the object. Local scope controls name visibility; storage duration controls lifetime. Recursion solves a smaller instance of a problem and requires a base case plus progress toward it.",
    why: "Small functions make validation, invariants and tests explicit. Understanding value passing prevents mistaken expectations about mutation and object lifetimes.",
    analogy:
      "A value argument is a photocopy; a pointer argument is a copied address that can still lead to the original object.",
    code: '#include <stdio.h>\nint factorial(int n);\nvoid increment(int *value);\nint factorial(int n) {\n    return n <= 1 ? 1 : n * factorial(n - 1);\n}\nvoid increment(int *value) {\n    if (value) ++*value;\n}\nint main(void) {\n    int n = 4;\n    increment(&n);\n    printf("%d %d\\n", n, factorial(n));\n    return 0;\n}',
    output: "5 120",
    notes: [
      "The factorial example is restricted to a small nonnegative input; larger results overflow int and deep recursion can exhaust the call stack.",
      "Never return the address of a local automatic variable. It ceases to exist after the function returns.",
      "Expose array lengths and ownership in function contracts. A pointer alone does not state capacity, mutability or whether it may be null.",
    ],
    mistakes: [
      "Defining a function with types different from its declaration.",
      "Writing recursion without a terminating base case.",
    ],
    exercise:
      "Write an iterative factorial with validated bounds, and a swap function taking two int pointers. Test null-pointer handling if the contract permits null.",
    quiz: [
      "When an int pointer is passed, what is copied?",
      [
        "The whole caller stack",
        "The pointer value",
        "No argument",
        "The function definition",
      ],
      1,
      "The copied pointer value still identifies the same pointed-to object.",
    ],
    interview: [
      "Is passing an address still pass by value?",
      "How do scope and lifetime differ?",
    ],
    useCase:
      "Separate parsing, calculation and state changes into testable interfaces.",
  },
  {
    id: "arrays",
    title: "Arrays, Traversal, Search and Sorting",
    topics: [
      "Arrays",
      "1D",
      "2D",
      "multidimensional",
      "traversal",
      "searching",
      "sorting",
      "arrays with functions",
    ],
    explanation:
      "An array stores a contiguous sequence of elements of one type. Its indexes run from zero through length minus one; C does not perform automatic bounds checks. In most expressions an array converts to a pointer to its first element. A function receiving that pointer cannot recover the original array length with sizeof. A two-dimensional array is an array of rows, and a parameter must preserve the row width or use a different explicit representation.",
    why: "Correct lengths and row strides are essential to safe iteration and interoperable APIs. Search and sort illustrate the cost of different traversals.",
    analogy:
      "An array is a row of numbered lockers; knowing the first locker’s address does not tell you how many lockers are yours.",
    code: '#include <stdio.h>\n#include <stddef.h>\nint sum(const int values[], size_t length) {\n    int result = 0;\n    for (size_t i = 0; i < length; ++i) result += values[i];\n    return result;\n}\nint main(void) {\n    int a[] = {4, 1, 3};\n    size_t n = sizeof a / sizeof a[0];\n    for (size_t i = 1; i < n; ++i) {\n        int value = a[i];\n        size_t j = i;\n        while (j > 0 && a[j - 1] > value) { a[j] = a[j - 1]; --j; }\n        a[j] = value;\n    }\n    printf("%d %d %d sum=%d\\n", a[0], a[1], a[2], sum(a, n));\n    return 0;\n}',
    output: "1 3 4 sum=8",
    notes: [
      "The example uses insertion sort: O(n²) comparisons/moves in the worst case, O(1) extra storage, and a sorted prefix invariant.",
      "Linear search is O(n). Binary search is O(log n) comparisons but requires sorted data and carefully defined bounds.",
      "For int matrix[2][3], each row contains three ints; a pointer-to-row type is not the same as int **.",
    ],
    mistakes: [
      "Using sizeof on a function’s array parameter to find the caller’s element count.",
      "Accessing element a[n] or creating a negative index.",
    ],
    exercise:
      "Write linear search returning an index or a separate not-found result, then sum each row of a 2×3 matrix.",
    quiz: [
      "Which additional argument should a function receiving an array usually accept?",
      [
        "Its length",
        "The compiler name",
        "Its printed output",
        "Only sizeof(pointer)",
      ],
      0,
      "The function needs an explicit valid extent.",
    ],
    interview: [
      "Why is an array parameter effectively a pointer parameter?",
      "Why does binary search require sorted input?",
    ],
    useCase: "Process sensor buffers, records and rectangular image data.",
  },
  {
    id: "strings",
    title: "Character Arrays and Safe Strings",
    topics: [
      "Strings",
      "character arrays",
      "null terminator",
      "string input",
      "strlen",
      "strcpy",
      "strcat",
      "strcmp",
      "manual operations",
    ],
    explanation:
      "A C string is a character sequence ending at the first null byte. Capacity includes space for that terminator, while strlen counts characters before it. strcmp compares string contents and returns a value less than, equal to or greater than zero; pointer comparison is not textual comparison. strcpy and strcat do not know the destination capacity, so the caller must establish sufficient space before using them. Manual loops must also preserve the terminator.",
    why: "String bugs frequently become out-of-bounds reads or writes. Track capacity and logical length as separate quantities.",
    analogy:
      "The null byte is a stop sign in a street of character slots; without it a reader can walk past the street you own.",
    code: '#include <stdio.h>\n#include <string.h>\nint main(void) {\n    char message[32] = "Hi";\n    const char name[] = "Ada";\n    if (strlen(message) + 1 + strlen(name) + 1 > sizeof message) return 1;\n    strcat(message, " ");\n    strcat(message, name);\n    char copy[32];\n    strcpy(copy, message);\n    printf("%s length=%zu equal=%d\\n", copy, strlen(copy), strcmp(copy, message) == 0);\n    return 0;\n}',
    output: "Hi Ada length=6 equal=1",
    notes: [
      "The checked capacity includes the space, the name and the final null byte. The destination is initialized before concatenation.",
      "Use fgets for bounded line input and explicitly decide whether to keep or remove its newline. Embedded null bytes require a byte-buffer contract rather than ordinary string functions.",
      "strlen is O(n); avoid repeatedly recomputing it in a loop condition. strcpy/strcat require nonoverlapping valid strings.",
    ],
    mistakes: [
      "Allocating exactly strlen bytes and forgetting one byte for the terminator.",
      "Testing strings with == instead of strcmp.",
    ],
    exercise:
      "Implement a bounded manual string copy that reports insufficient capacity, and test a zero-capacity buffer and an exact-fit destination.",
    quiz: [
      'How many bytes are needed for the string "cat" including its terminator?',
      ["2", "3", "4", "Implementation always chooses 8"],
      2,
      "Three character bytes plus one null byte.",
    ],
    interview: [
      "How do sizeof an array and strlen its string differ?",
      "Why is strcmp’s result not guaranteed to be exactly -1 or 1?",
    ],
    useCase:
      "Handle names, commands and formatted records with explicit capacity.",
  },
  {
    id: "pointers",
    title: "Pointers, Indirection and Function Pointers",
    topics: [
      "Pointers",
      "pointer basics",
      "address operator",
      "dereferencing",
      "pointer arithmetic",
      "pointers and arrays",
      "pointers and strings",
      "double pointers",
      "function pointers",
      "null pointers",
    ],
    explanation:
      "A pointer value identifies an object or function, or is a null pointer. & obtains an address and * follows a valid object pointer to its object. Pointer arithmetic moves by element size and is defined only within the same array object, including a one-past position that must not be dereferenced. A pointer-to-pointer can let a function update the caller’s pointer. A function pointer has a signature that must match the called function.",
    why: "Pointers connect C’s data model to storage lifetime. Validity requires the right object, bounds, alignment and lifetime, not merely a nonzero numeric address.",
    analogy:
      "An address card is useful only while the building exists and the room is accessible; copying the card does not extend the building’s life.",
    code: '#include <stdio.h>\nint twice(int value) { return value * 2; }\nvoid advance(const int **cursor) { ++*cursor; }\nint main(void) {\n    int values[] = {3, 7, 9};\n    const int *p = values;\n    int (*operation)(int) = twice;\n    advance(&p);\n    printf("%d %d\\n", *p, operation(values[0]));\n    const int *missing = NULL;\n    if (!missing) puts("No object");\n    return 0;\n}',
    output: "7 6\nNo object",
    notes: [
      "A non-null pointer can still dangle. Never dereference before establishing a live object and valid index.",
      "Use const int * when the pointed-to ints should not be modified through that pointer. int *const instead restricts reassignment of the pointer itself.",
      "The example advances only once within a three-element array. Function pointers support callbacks without storing a pointer to an automatic function object.",
    ],
    mistakes: [
      "Dereferencing NULL or a freed allocation.",
      "Advancing a pointer beyond its array and assuming adjacent memory is usable.",
    ],
    exercise:
      "Write a function that finds the largest element using const pointers and a length; document its behavior for an empty range.",
    quiz: [
      "May you dereference a one-past pointer?",
      ["Yes, always", "Only when cast", "No", "Only for int arrays"],
      2,
      "One-past positions support range calculations, not element access.",
    ],
    interview: [
      "How does int ** differ from a two-dimensional array?",
      "What makes a pointer valid for dereferencing?",
    ],
    useCase:
      "Implement callbacks, efficient buffer traversal and explicit output parameters.",
  },
  {
    id: "records",
    title: "Structures, Unions, typedef and enum",
    topics: [
      "Structures",
      "struct",
      "nested structures",
      "arrays of structures",
      "pointers to structures",
      "typedef",
      "union",
      "enum",
    ],
    explanation:
      "A struct groups named members into one value. An array of structs models several records, and the -> operator accesses a member through a struct pointer. typedef introduces an alias for a type; it does not allocate storage. enum gives readable names to integer constants. A union shares storage among its members, so a tagged union pairs it with an explicit tag describing which representation is currently valid.",
    why: "Domain records make interfaces clearer than parallel unrelated arrays. Tagged representations prevent code from interpreting the same bytes as the wrong kind of value.",
    analogy:
      "A struct is a form with several fields; a union is one compartment that can hold different kinds of item, with a label identifying the current kind.",
    code: '#include <stdio.h>\ntypedef struct { int year; int month; } Date;\ntypedef struct { const char *name; Date enrolled; } Student;\nenum Kind { INTEGER, DECIMAL };\ntypedef struct { enum Kind kind; union { int whole; double fraction; } data; } Value;\nint main(void) {\n    Student students[] = {{"Ada", {2026, 8}}, {"Lin", {2026, 9}}};\n    const Student *first = &students[0];\n    Value value = {.kind = INTEGER, .data.whole = 42};\n    printf("%s %d\\n", first->name, first->enrolled.year);\n    if (value.kind == INTEGER) printf("%d\\n", value.data.whole);\n    return 0;\n}',
    output: "Ada 2026\n42",
    notes: [
      "Structs may contain padding; sizeof a struct need not equal the sum of member sizes. Raw struct dumps are not portable file/network formats.",
      "The tag is part of the interface contract. Access a representation only after checking the tag that the program maintains.",
      "Pointers stored inside a struct need an ownership/lifetime policy; copying a struct copies those pointer values, not the pointed-to allocations.",
    ],
    mistakes: [
      "Using . on a pointer where -> is needed.",
      "Assuming a shallow struct copy duplicates owned dynamic strings.",
    ],
    exercise:
      "Build a small array of student records and search it by ID. Add a tagged result that contains either a found record index or an error code.",
    quiz: [
      "What does typedef do?",
      [
        "Creates a type alias",
        "Allocates heap memory",
        "Copies a record",
        "Changes every member to int",
      ],
      0,
      "It introduces an alternate name for a type.",
    ],
    interview: [
      "Why can a struct contain padding?",
      "How do you safely represent several alternative value kinds?",
    ],
    useCase:
      "Model protocol messages, students, inventory items and tagged results.",
  },
  {
    id: "memory",
    title: "Dynamic Memory and Lifetime",
    topics: [
      "Dynamic Memory",
      "malloc",
      "calloc",
      "realloc",
      "free",
      "stack vs heap",
      "memory leaks",
      "dangling pointers",
    ],
    explanation:
      "Automatic objects live for their block or function lifetime, while allocated storage remains until it is released. malloc obtains uninitialized bytes, calloc obtains zero-initialized storage, and realloc may move an allocation. Use a temporary pointer for realloc so failure does not lose the original allocation. free releases owned allocated storage; freeing twice, freeing a nonallocated pointer or using a released object is invalid. Ownership should identify exactly who releases each allocation.",
    why: "Explicit ownership prevents leaks, use-after-free bugs and double releases, especially on error paths where successful setup is only partial.",
    analogy:
      "Allocated storage is rented space: keep the contract, check the size and return it once; an old address is not permission to enter after the lease ends.",
    code: '#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n    size_t n = 3;\n    int *values = calloc(n, sizeof *values);\n    if (!values) return 1;\n    values[0] = 4;\n    int *larger = realloc(values, 5 * sizeof *values);\n    if (!larger) { free(values); return 1; }\n    values = larger;\n    values[3] = 8;\n    values[4] = 9;\n    printf("%d %d %d\\n", values[0], values[1], values[4]);\n    free(values);\n    values = NULL;\n    return 0;\n}',
    output: "4 0 9",
    notes: [
      "Check size multiplications for overflow before allocation when counts come from input. malloc(n * sizeof *p) must describe a representable size.",
      "realloc does not initialize the newly added region. Existing aliases become invalid if the block moves, even if one owning pointer is updated.",
      "free(NULL) is allowed, but setting one pointer to NULL does not repair other aliases. Tools such as AddressSanitizer can detect many lifetime and bounds failures in trusted local testing.",
    ],
    mistakes: [
      "Assigning realloc directly to the only pointer and leaking storage when it fails.",
      "Returning an address into a local automatic array.",
    ],
    exercise:
      "Implement a growable integer buffer with length/capacity, guarded growth and a single cleanup path. Test allocation-error handling by a controlled allocator stub.",
    quiz: [
      "Which region does realloc initialize to zero?",
      [
        "All bytes",
        "Only added bytes",
        "None by contract",
        "Only the first element",
      ],
      2,
      "Reallocation preserves the old prefix but does not promise initialization of added bytes.",
    ],
    interview: [
      "What happens to aliases after realloc moves a block?",
      "What is the difference between a leak and a dangling pointer?",
    ],
    useCase: "Manage a resizable input buffer or variable-size record list.",
  },
  {
    id: "files",
    title: "File Handling and Error Recovery",
    topics: [
      "File Handling",
      "fopen",
      "fclose",
      "fprintf",
      "fscanf",
      "fread",
      "fwrite",
      "fgets",
      "fputs",
      "modes",
      "errors",
    ],
    explanation:
      "A FILE stream represents buffered I/O state. fopen selects a mode such as r, w or a; w truncates an existing file, so mode choice is a data-safety decision. Every operation can fail, including the final buffered flush during fclose. Text functions operate on formatted text or lines, while fread/fwrite transfer element counts that must be checked. End-of-file is an observed read outcome; do not use while(!feof(file)) as a prediction that the next read will succeed.",
    why: "Reliable persistence requires detecting short reads/writes and closing resources on every path without destroying an existing file unintentionally.",
    analogy:
      "A file stream is a delivery channel with its own buffers; handing data to the channel is not the same as confirming it reached storage.",
    code: '#include <stdio.h>\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) { perror("tmpfile"); return 1; }\n    if (fprintf(file, "%d %d\\n", 12, 8) < 0) { fclose(file); return 1; }\n    rewind(file);\n    int a, b;\n    if (fscanf(file, "%d %d", &a, &b) != 2) { fclose(file); return 1; }\n    printf("total=%d\\n", a + b);\n    if (fclose(file) != 0) return 1;\n    return 0;\n}',
    output: "total=20",
    notes: [
      'tmpfile creates a temporary binary update stream that is removed when closed. For named files, fopen("records.txt", "r") must be checked before use.',
      "For bounded text, loop on fgets(line, sizeof line, file). For binary records, compare fread/fwrite return counts and use an explicit portable encoding instead of raw structs.",
      "When mixing reads and writes on an update stream, obey the required positioning/flush rules. Check ferror after a read loop and preserve the original data when replacing a file.",
    ],
    mistakes: [
      "Using w when the intention was to append or read.",
      "Treating EOF as a normal character stored in char.",
    ],
    exercise:
      "Save validated inventory records to a temporary file, reopen/read them, and test a missing file, malformed line and write failure without losing the original data.",
    quiz: [
      "What does fopen with mode w do to an existing file?",
      [
        "Appends",
        "Truncates it",
        "Makes it read-only",
        "Guarantees durability",
      ],
      1,
      "w creates or truncates the file.",
    ],
    interview: [
      "Why can fclose report an error?",
      "How do you distinguish EOF from a read error?",
    ],
    useCase: "Implement import/export, logs and small local data files.",
  },
  {
    id: "preprocessor",
    title: "Preprocessor and Header Boundaries",
    topics: [
      "Preprocessor",
      "#include",
      "#define",
      "macros",
      "conditional compilation",
      "header guards",
    ],
    explanation:
      "The preprocessor runs before type-checked C compilation. #include brings declarations into a translation unit, #define performs token replacement, and #if/#ifdef select source regions. Function-like macros can evaluate an argument more than once and can interact unexpectedly with operator precedence. Prefer a typed function when repeated evaluation or debugging matters. Header guards prevent repeated declarations/definitions within the same translation unit; they do not replace a deliberate separate-compilation design.",
    why: "Clear headers and safe macros prevent build errors that become difficult to understand once a project contains several source files.",
    analogy:
      "Preprocessing is editing the recipe before the cook sees it; the compiler cannot type-check choices that were removed before compilation.",
    code: '#include <stdio.h>\n#ifndef SCALE_FACTOR\n#define SCALE_FACTOR 3\n#endif\n#define SQUARE_VALUE(x) ((x) * (x))\nstatic int square(int x) { return x * x; }\nint main(void) {\n    int value = 4;\n    printf("%d %d %d\\n", SCALE_FACTOR, SQUARE_VALUE(value + 1), square(value));\n    return 0;\n}',
    output: "3 25 16",
    notes: [
      "A conventional header begins #ifndef PROJECT_HEADER_H then #define PROJECT_HEADER_H and ends #endif. Put interfaces there and ordinary externally linked function definitions in one .c file.",
      "Parenthesizing macro arguments and the whole expansion protects grouping but does not make SQUARE_VALUE(i++) safe; use square(i++) instead.",
      "Use -DNAME=value for controlled build configuration and inspect preprocessed output with gcc -E when diagnosing expansion problems.",
    ],
    mistakes: [
      "Writing a macro that evaluates a side-effecting argument twice.",
      "Defining ordinary global functions in a header included by several .c files.",
    ],
    exercise:
      "Split a calculator into a guarded header, implementation and main source file. Build both translation units and override one compile-time flag.",
    quiz: [
      "Do parentheses prevent a macro argument from being evaluated twice?",
      ["Yes", "No", "Only on GCC", "Only for pointers"],
      1,
      "Parentheses change grouping, not the number of occurrences of an argument.",
    ],
    interview: [
      "What does a header guard prevent?",
      "When should a static inline function replace a macro?",
    ],
    useCase:
      "Build portable feature switches and maintainable multi-file libraries.",
  },
  {
    id: "advanced",
    title: "Command Arguments and Data Structures",
    topics: [
      "Data Structures",
      "command line arguments",
      "function pointers",
      "bit manipulation",
      "linked lists",
      "stacks",
      "queues",
      "trees basics",
    ],
    explanation:
      "argc counts command-line arguments and argv points to null-terminated argument strings; parse them with the same care as other untrusted input. A linked node stores data plus links to other nodes. A stack removes the most recently inserted element, a queue removes the earliest, and a tree gives nodes a hierarchy of children. Representation, ownership and operation invariants matter more than the type names: a structure must remain valid after empty-state operations, insertion, removal and failure.",
    why: "These foundations support parsers, task queues and indexes while exposing the memory and complexity costs that a higher-level container often hides.",
    analogy:
      "A linked list is a chain of cards containing the address of the next card; a tree adds branches with a deliberate traversal order.",
    code: '#include <stdio.h>\ntypedef struct Node { int value; struct Node *next; } Node;\ntypedef struct Tree { int value; struct Tree *left, *right; } Tree;\nint total(const Tree *tree) {\n    return tree ? tree->value + total(tree->left) + total(tree->right) : 0;\n}\nint main(int argc, char *argv[]) {\n    (void)argc; (void)argv;\n    Node second = {8, NULL};\n    Node first = {3, &second};\n    for (const Node *p = &first; p; p = p->next) printf("%d ", p->value);\n    Tree leaf = {4, NULL, NULL};\n    Tree root = {6, &leaf, NULL};\n    printf("tree=%d\\n", total(&root));\n    return 0;\n}',
    output: "3 8 tree=10",
    notes: [
      "This example uses automatic nodes with lifetimes covering traversal. A dynamically allocated structure needs a destroy operation that visits and frees every owned node once.",
      "A linked stack can push/pop at its head in O(1); a queue with head and tail can enqueue/dequeue in O(1). An empty removal needs an explicit failure result.",
      "Tree traversal visits O(n) nodes with O(height) call-stack space. An unbalanced search tree can degrade to linear search; a graph additionally needs visited-state handling for cycles.",
    ],
    mistakes: [
      "Losing the old head before linking a newly inserted node.",
      "Freeing a node and then following its next pointer.",
    ],
    exercise:
      "Implement push/pop and enqueue/dequeue with empty-case tests, then write a postorder tree cleanup function and explain its lifetime invariant.",
    quiz: [
      "Which discipline describes a queue?",
      [
        "Last in, first out",
        "First in, first out",
        "Always sorted",
        "Random removal",
      ],
      1,
      "A queue removes items in insertion order.",
    ],
    interview: [
      "Why does a queue often keep a tail pointer?",
      "What is the worst-case depth of an unbalanced tree?",
    ],
    useCase:
      "Implement a work queue, expression tree or callback-driven command-line utility.",
  },
];
export const cCourse: AcademyCourse = {
  id: "c",
  title: "C Programming",
  description:
    "A complete original C17 path: compiler fundamentals, safe input, arrays, pointers, records, memory, files and eight console projects.",
  level: "Beginner",
  category: "Programming",
  modules: [
    ...modules.map((m) => ({ id: m.id, title: m.title, topics: m.topics })),
    {
      id: "projects",
      title: "C Projects",
      topics: cProjects.map((p) => p.title),
    },
  ],
  sources: resourcesFor("C"),
  lessons: [...modules, ...cProjects].map((m) => nativeLesson("c", m)),
};
