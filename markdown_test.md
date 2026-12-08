# Markdown Renderer Test Document

Welcome to the **complete** markdown test! This document tests *all* markdown features.

## Text Formatting

### Basic Styling
- **Bold text** using double asterisks
- *Italic text* using single asterisks
- ***Bold and italic*** using triple asterisks
- ~~Strikethrough~~ using double tildes
- `inline code` using backticks

### Lists

#### Unordered List
- First item
- Second item
  - Nested item (if supported)
- Third item

#### Ordered List
1. First step
2. Second step
3. Third step

#### Task List
- [x] Completed task
- [ ] Pending task
- [ ] Another pending task

## Links and Images

### Links
[Visit GitHub](https://github.com)
[Visit Google](https://google.com)

### Images (placeholder)
![Alt text for image](https://via.placeholder.com/150)

## Code Blocks

### JavaScript
```javascript
function greet(name) {
    console.log(`Hello, ${name}!`);
    return `Welcome to Markdown Renderer`;
}

greet("World");
```

### Python
```python
def calculate_sum(a, b):
    result = a + b
    print(f"Sum: {result}")
    return result

calculate_sum(10, 20)
```

### C# (for testing your language preference)
```csharp
public class Program
{
    public static void Main()
    {
        Console.WriteLine("Hello from C#!");
        var numbers = new List<int> { 1, 2, 3, 4, 5 };
        var sum = numbers.Sum();
        Console.WriteLine($"Sum: {sum}");
    }
}
```

## Tables

| Feature | Status | Priority |
|---------|--------|----------|
| Text Formatting | ✅ Working | High |
| Code Blocks | ✅ Working | High |
| Tables | ✅ Working | Medium |
| Mermaid | 🔄 Testing | High |
| PDF Export | 🔄 Testing | Medium |

## Colored priority bars

```priority-bars
[
  { "label": "Polish the welcome screen", "rating": "Low", "level": 1 },
  { "label": "Review keyboard navigation", "rating": "Medium", "level": 2 },
  { "label": "Improve table readability", "rating": "High", "level": 3 },
  { "label": "Verify offline image loading", "rating": "Very high", "level": 4 },
  { "label": "Prevent content loss during export", "rating": "Critical", "level": 5 }
]
```

Check that the bars fill one through five segments in order. The first two use green, the third uses bronze, the fourth uses amber, and the fifth uses red. Check that the rating labels and colored bars also appear in the PDF.

## Blockquotes

> This is a blockquote.
> It can span multiple lines.
> 
> > Nested blockquotes are also possible!

## Horizontal Rules

---

## Special Characters & Emojis

Testing special characters: & < > " ' 
Testing emojis: 😀 🚀 💻 ⭐ ❤️ 📝 ✅

## Mermaid Diagrams

### Wide flowchart

```mermaid
flowchart LR
    A["Open a local Markdown file"] --> B["Detect the source encoding"]
    B --> C["Choose a preview mode"]
    C --> D["Parse and sanitize the document"]
    D --> E["Load figures and draw diagrams"]
    E --> F["Display the document preview"]
    F --> G["Paginate and export PDF"]
```

- In a wide window, check that the flowchart uses the available space and the labels are readable at the starting zoom.
- In a narrow window, scroll or drag from the first node to the last. Zoom in, then use **Reset View** to restore the starting size and position.
- Hold **Ctrl** and scroll up or down over the diagram to zoom around the pointer. The rest of the preview and the compact diagram should keep their current scale. Try scrolling without **Ctrl** and using **Ctrl**+scroll outside the diagram to check that normal scrolling and page zoom still work.
- Export to PDF while zoomed in and panned to the right. The PDF should include the entire flowchart.

### Compact flowchart

```mermaid
flowchart LR
    A[Draft] --> B[Review]
```

In a wide window, check that this diagram stays compact and centered.

### Flowchart
```mermaid
graph TD
    A[Start] --> B{Is it working?}
    B -->|Yes| C[Great!]
    B -->|No| D[Debug]
    D --> A
    C --> E[End]
```

### Sequence Diagram
```mermaid
sequenceDiagram
    participant User
    participant App
    participant Renderer
    User->>App: Enter Markdown
    App->>Renderer: Parse Content
    Renderer->>App: Return HTML
    App->>User: Display Output
```

### Class Diagram
```mermaid
classDiagram
    class MarkdownRenderer {
        +String content
        +render()
        +parse()
    }
    class UIControls {
        +setDirection()
        +setTheme()
    }
    MarkdownRenderer --> UIControls
```

### Gantt Chart
```mermaid
gantt
    title Project Timeline
    dateFormat YYYY-MM-DD
    section Development
    Planning           :2026-01-01, 7d
    Implementation     :2026-01-08, 14d
    Testing           :2026-01-22, 7d
    section Deployment
    Release           :2026-01-29, 3d
```

### Pie Chart
```mermaid
pie title Programming Languages Used
    "JavaScript" : 35
    "C#" : 30
    "Python" : 20
    "CSS" : 15
```

## RTL Text Testing (Right-to-Left)

### Arabic Text
مرحبا بك في اختبار اللغة العربية. هذا النص يجب أن يظهر من اليمين إلى اليسار.

### Hebrew Text
שלום! זה טקסט בעברית לבדיקת התמיכה ב-RTL.

### Persian Text
سلام! این متن فارسی برای تست جهت راست به چپ است.

## Mixed Content (LTR + RTL)

This is English text with some العربية mixed in, and then back to English.

## Mathematical Expressions (if supported)

Inline math: The formula is x² + y² = z²

Block math:
E = mc²

## Long Content Test

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

### Subsection with More Text

Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.

## Icon Test (Font Awesome)

If Font Awesome is loaded correctly, you should see these icons:
- Home: 🏠 (or <i class="fas fa-home"></i> if rendered as HTML)
- Heart: ❤️ (or <i class="fas fa-heart"></i> if rendered as HTML)
- Star: ⭐ (or <i class="fas fa-star"></i> if rendered as HTML)

---

## Footer

**Test completed!** If you can see all the sections above with proper formatting, icons, tables, code blocks, and Mermaid diagrams, then your Markdown Renderer is working perfectly! 🎉

Last updated: February 12, 2026
