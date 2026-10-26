/** The existing editor is a textarea with escaped React syntax spans (not
 * Monaco). Extend its lexer without replacing the editor or other languages. */
const keywords = new Set(
  "int long short unsigned signed char double float bool void const auto struct union enum typedef volatile restrict inline sizeof _Bool _Alignas _Alignof _Atomic _Generic _Noreturn _Static_assert _Thread_local static extern register class public private protected virtual explicit constexpr noexcept friend this return if else for while do break continue switch case default new delete template typename try catch throw using namespace nullptr true false def function let var import from SELECT WHERE FROM async await export extends implements yield with pass lambda in and or not is None True False finally null undefined".split(
    " ",
  ),
);
const pattern =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^[ \t]*#[^\n]*|\b(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b|\b[A-Za-z_]\w*\b|(?:==|!=|<=|>=|->|&&|\|\||<<|>>|\+\+|--|[-+*/%=&|^!<>?:~]))/gm;
export interface CodeToken {
  text: string;
  className: string;
}
export function tokenizeCode(code: string): CodeToken[] {
  const parts = code.split(pattern);
  return parts.map((text, i) => ({
    text,
    className: /^\/[/\*]/.test(text)
      ? "token-comment"
      : /^["']/.test(text)
        ? "token-string"
        : /^[ \t]*#/.test(text)
          ? "token-directive"
          : /^\d/.test(text)
            ? "token-number"
            : keywords.has(text)
              ? "token-keyword"
              : /^[A-Za-z_]\w*$/.test(text)
                ? /^\s*\(/.test(parts[i + 1] || "")
                  ? "token-function"
                  : "token-variable"
                : /^(?:==|!=|<=|>=|->|&&|\|\||<<|>>|\+\+|--|[-+*/%=&|^!<>?:~])$/.test(
                      text,
                    )
                  ? "token-operator"
                  : "",
  }));
}
