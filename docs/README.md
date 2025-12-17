# W65C02SXB Firmware Documentation

Welcome to the documentation for the W65C02SXB firmware reverse engineering project!

## 📚 For Whom is This Documentation?

This documentation is written for **beginner 65C02 programmers** who:

- Have basic programming knowledge (in any language)
- Are new to assembly language and/or the 6502 architecture
- Want to learn how real firmware works by studying a practical example
- Have interest in retro computing, embedded systems, or low-level programming

## 🗂️ Documentation Structure

### 1. Concepts (`concepts/`)

Fundamental concepts explained with practical examples from the firmware.

| Document | Description |
|----------|-------------|
| [65C02 Registers](concepts/registers.md) | The CPU's workspace: A, X, Y, SP, P |
| [The Stack](concepts/stack.md) | Push, Pull, and how JSR/RTS work |
| [Addressing Modes](concepts/addressing-modes.md) | Different ways to access memory |
| [Interrupts](concepts/interrupts.md) | IRQ, NMI, BRK explained |
| [Zero Page](concepts/zero-page.md) | The fast memory region |
| [Memory-Mapped I/O](concepts/memory-mapped-io.md) | How hardware is controlled |

### 2. Architecture (`architecture/`)

High-level documentation about the firmware structure.

| Document | Description |
|----------|-------------|
| [Memory Map](architecture/memory-map.md) | Complete memory layout |
| [Boot Sequence](architecture/boot-sequence.md) | What happens at power-on |
| [Interrupt Flow](architecture/interrupt-flow.md) | How interrupts are handled |
| [Monitor Commands](architecture/monitor-commands.md) | Built-in debugger commands |

### 3. Hardware (`hardware/`)

How the firmware communicates with hardware components.

| Document | Description |
|----------|-------------|
| [VIA Overview](hardware/via-overview.md) | Versatile Interface Adapter basics |
| [USB FIFO Protocol](hardware/usb-fifo.md) | FT245RL communication |
| [ROM Banking](hardware/rom-banking.md) | Switching between ROM banks |
| [Flash Programming](hardware/flash-programming.md) | Writing to Flash ROM |

### 4. Code Walkthroughs (`walkthroughs/`)

Step-by-step analysis of specific routines.

| Document | Description |
|----------|-------------|
| [Reset Handler](walkthroughs/reset-handler.md) | The first code that runs |
| [CPU State Save](walkthroughs/cpu-state-save.md) | Saving register values |
| [USB Send/Receive](walkthroughs/usb-communication.md) | Sending data over USB |

## 🚀 Suggested Learning Path

### Week 1: Foundations

1. Read [Memory Map](architecture/memory-map.md) for the big picture
2. Study [65C02 Registers](concepts/registers.md)
3. Explore [The Stack](concepts/stack.md)

### Week 2: Code Flow

1. Follow [Boot Sequence](architecture/boot-sequence.md)
2. Walk through [Reset Handler](walkthroughs/reset-handler.md)
3. Learn about [Interrupts](concepts/interrupts.md)

### Week 3: Hardware Interaction

1. Understand [Memory-Mapped I/O](concepts/memory-mapped-io.md)
2. Study [VIA Overview](hardware/via-overview.md)
3. Explore [USB FIFO Protocol](hardware/usb-fifo.md)

### Week 4: Advanced Topics

1. Learn [ROM Banking](hardware/rom-banking.md)
2. Study [Flash Programming](hardware/flash-programming.md)
3. Explore remaining walkthroughs

## 📖 How to Read These Documents

Each document follows a consistent structure:

```text
Introduction          - What we'll learn and why
Prerequisites         - What you should know first
Main Content          - Concepts with code examples
Hands-on Exercises    - Practice suggestions
Summary               - Key takeaways
Next Steps            - Where to continue
```

## 🔗 Quick References

- [HARDWARE.md](../HARDWARE.md) - Complete hardware documentation
- [AGENTS.md](../AGENTS.md) - Technical project details
- [Source Code](../src/) - The reverse-engineered assembly

## 💡 Tips for Beginners

1. **Don't rush** - Assembly takes time to understand
2. **Use a reference** - Keep a 65C02 opcode card nearby
3. **Read the comments** - The source code is heavily documented
4. **Experiment** - If you have the hardware, try things out!
5. **Ask questions** - The 6502 community is friendly and helpful

---

*Happy learning! The 65C02 is a beautiful processor, and understanding it opens doors to retro computing, embedded systems, and a deeper appreciation of how computers work at their core.*
