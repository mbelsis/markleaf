---
title: Markdown Guide
tags: [reference, sample]
---

# Markdown Guide

Everything on this page is live. Edit the left side and watch the preview update. This document is a copy, so change whatever you like.

## Text

**Bold**, *italic*, ***both***, ~~strikethrough~~, ==highlight==, `inline code`, H~2~O and x^2^.

A [link](https://commonmark.org), a bare link https://example.com, and an emoji :rocket:

Press <kbd>⌘</kbd> <kbd>K</kbd> to insert a link.

## Lists

- Bulleted item
- Another item
    - Nested item
    - Press Tab to indent, Shift-Tab to outdent

1. First
2. Second
3. Third

- [x] Tasks can be ticked in the preview
- [ ] Click the checkbox and the source updates
- [ ] Press Return to continue a list

## Quotes and callouts

> Simplicity is the ultimate sophistication.

> [!NOTE]
> Callouts use the GitHub syntax: NOTE, TIP, IMPORTANT, WARNING and CAUTION.

> [!WARNING]
> Pasted images are saved in an `assets` folder next to your document.

## Code

```swift
struct Greeter {
    let name: String
    func greet() -> String { "Hello, \(name)!" }
}
```

```python
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b
```

## Tables

| Feature        | Shortcut | Notes                  |
| :------------- | :------: | ---------------------: |
| Bold           |   ⌘B     | Works on the selection |
| Find & replace |   ⌘F     | Regex supported        |
| Export PDF     |  ⇧⌘P     | Paginated              |

## Math

Inline math like $e^{i\pi} + 1 = 0$, and display math:

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

## Diagrams

```mermaid
flowchart LR
    Write[Write Markdown] --> Preview{Looks good?}
    Preview -- Yes --> Export[Export HTML or PDF]
    Preview -- No --> Write
```

## Footnotes and definitions

Markdown was created in 2004.[^1]

Term
: Its definition, using the definition-list syntax.

[^1]: By John Gruber, with help from Aaron Swartz.

---

<details>
<summary>Raw HTML works too</summary>

Anything unsafe, such as scripts, is removed from the preview.

</details>
