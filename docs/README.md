# W65C02SXB Firmware Documentation

Welcome to the documentation for the W65C02SXB firmware reverse engineering project!

## 🎓 Start Here: The Complete Learning Guide

**📚 New to 65C02 programming or want a structured learning path?**

👉 **[Start with the LEARNING GUIDE](LEARNING_GUIDE.md)** 👈

The Learning Guide is your complete journey from beginner to expert:
- **22 chapters** organized in 4 parts
- **20-30 hours** of structured learning
- **Step-by-step progression** from basics to advanced topics
- **Hands-on exercises** with real firmware code
- **No prior assembly experience required**

**It's like a book** - read it sequentially from start to finish!

---

## 📚 For Whom is This Documentation?

This documentation is written for **beginner 65C02 programmers** who:

- Have basic programming knowledge (in any language)
- Are new to assembly language and/or the 6502 architecture
- Want to learn how real firmware works by studying a practical example
- Have interest in retro computing, embedded systems, or low-level programming

---

## 🗺️ Two Ways to Use This Documentation

### 1. 📖 **Learning Path** (Recommended for beginners)

Follow the **[LEARNING GUIDE](LEARNING_GUIDE.md)** sequentially:
- Part I: Foundations (registers, stack, memory)
- Part II: The Firmware (reset, interrupts, commands)
- Part III: Hardware (VIA, USB, ROM banking)
- Part IV: Advanced Topics (timing, debugging, projects)

**Best for:** First-time learners who want a structured curriculum

### 2. 📑 **Reference Lookup** (For experienced readers)

Use this README to quickly find specific topics:
- Need to understand a specific concept? → See Concepts section below
- Want to trace a specific routine? → See Walkthroughs section
- Looking for hardware details? → See Hardware section

**Best for:** Experienced programmers needing quick reference

---

## 🗂️ Reference Documentation Structure

*Use this section for quick topic lookup*

### 1. Concepts (`concepts/`)

Fundamental concepts explained with practical examples from the firmware.

| Document | Description | Difficulty |
| ---------- | ------------- | ------------ |
| [65C02 Registers](concepts/registers.md) | The CPU's workspace: A, X, Y, SP, P | ⭐ Beginner |
| [The Stack](concepts/stack.md) | Push, Pull, and how JSR/RTS work | ⭐ Beginner |
| [Zero Page](concepts/zero-page.md) | The fast memory region | ⭐ Beginner |
| [Addressing Modes](concepts/addressing-modes.md) | Different ways to access memory | ⭐⭐ Intermediate |
| [Memory-Mapped I/O](concepts/memory-mapped-io.md) | How hardware is controlled | ⭐⭐ Intermediate |
| [Interrupts](concepts/interrupts.md) | IRQ, NMI, BRK explained | ⭐⭐ Intermediate |

### 2. Architecture (`architecture/`)

High-level documentation about the firmware structure.

| Document | Description | Difficulty |
| ---------- | ------------- | ------------ |
| [**Module Architecture**](architecture/module-architecture.md) | **NEW:** 8-module structure, responsibilities & dependencies | ⭐⭐ Intermediate |
| [Memory Map](architecture/memory-map.md) | Complete memory layout | ⭐ Beginner |
| [Boot Sequence](architecture/boot-sequence.md) | What happens at power-on | ⭐⭐ Intermediate |
| [Interrupt Flow](architecture/interrupt-flow.md) | How interrupts are handled | ⭐⭐ Intermediate |
| [Monitor Commands](architecture/monitor-commands.md) | Built-in debugger commands (detailed reference) | ⭐⭐⭐ Advanced |
| [**USB Implementation**](architecture/usb-implementation.md) | **NEW:** Deep dive into USB FIFO code (usb.s) | ⭐⭐⭐ Advanced |
| [**ROM Banking Implementation**](architecture/banking-implementation.md) | **NEW:** Deep dive into ROM bank control (banking.s) | ⭐⭐⭐ Advanced |

**Quick Reference:** [**Commands Overview**](COMMANDS_OVERVIEW.md) - All 10 commands with examples

### 3. Hardware (`hardware/`)

How the firmware communicates with hardware components.

| Document | Description | Difficulty |
| ---------- | ------------- | ------------ |
| [VIA Overview](hardware/via-overview.md) | Versatile Interface Adapter basics | ⭐⭐ Intermediate |
| [USB FIFO Protocol](hardware/usb-fifo.md) | FT245RL communication | ⭐⭐ Intermediate |
| [ROM Banking](hardware/rom-banking.md) | Switching between ROM banks | ⭐⭐⭐ Advanced |
| [PIA Overview](hardware/pia-overview.md) | Parallel Interface Adapter | ⭐⭐ Intermediate |
| [ACIA Overview](hardware/acia-overview.md) | Serial UART interface | ⭐⭐ Intermediate |
| [Flash Programming](hardware/flash-programming.md) | Writing to Flash ROM | ⭐⭐⭐ Advanced |

### 4. Code Walkthroughs (`walkthroughs/`)

Step-by-step analysis of specific routines with line-by-line explanations.

| Document | Description | Difficulty |
| ---------- | ------------- | ------------ |
| [Reset Handler](walkthroughs/reset-handler.md) | The first code that runs | ⭐⭐ Intermediate |
| [CPU State Save](walkthroughs/cpu-state-save.md) | Saving register values | ⭐⭐ Intermediate |
| [USB Communication](walkthroughs/usb-communication.md) | Sending/receiving data over USB | ⭐⭐⭐ Advanced |

---

## 🎯 Quick Start Guides

### "I want to understand the firmware in 30 minutes"
1. Read [Project README](../README.md) (10 min)
2. Skim [Memory Map](architecture/memory-map.md) (10 min)
3. Read [Commands Overview](COMMANDS_OVERVIEW.md) (10 min)

### "I want to trace what happens at power-on"
1. [Boot Sequence](architecture/boot-sequence.md) - Overview
2. [Reset Handler](walkthroughs/reset-handler.md) - Detailed walkthrough
3. Open [src/main.s](../src/main.s) - Follow along in source

### "I want to understand USB communication"
1. [USB FIFO Protocol](hardware/usb-fifo.md) - Hardware overview
2. [USB Communication](walkthroughs/usb-communication.md) - Code walkthrough
3. Open [src/via2.s](../src/via2.s) - Study L84CB and L84F0

### "I want to learn 6502 assembly from scratch"
👉 **Use the [LEARNING GUIDE](LEARNING_GUIDE.md)** - It's designed exactly for this!

---

## 📖 Source Code Documentation

All firmware source files are **fully documented** with comprehensive inline comments:

| File | Address Range | Description |
| ------ | --------------- | ------------- |
| [src/data.s](../src/data.s) | $8000-$80FF | Header, version, function pointers |
| [src/main.s](../src/main.s) | $8100-$81A8 | Reset, CPU detection, interrupt vectors |
| [src/monitor.s](../src/monitor.s) | $81A9-$81F9 | Monitor sync loop, command dispatch |
| [src/commands.s](../src/commands.s) | $81FA-$8403 | All 10 command handlers |
| [src/interrupts.s](../src/interrupts.s) | $8404-$846D | IRQ/BRK handling, state save |
| [src/usb.s](../src/usb.s) | $8476-$851E | USB FIFO communication + VIA2 init |
| [src/banking.s](../src/banking.s) | $8529-$8530 | ROM bank selection helpers |
| [src/via2.s](../src/via2.s) | $8537 | Legacy placeholder (alignment only) |

Each source file includes:
- Block comment headers (Inputs/Outputs/Modifies/Description)
- Line-by-line inline comments explaining each instruction
- Protocol documentation and timing details
- Cross-references to related documentation

---

## 🔗 Related Documentation

### Project Documentation
- [README.md](../README.md) - Project overview and quick start
- [HARDWARE.md](../HARDWARE.md) - Complete board hardware reference
- [AGENTS.md](../AGENTS.md) - Reverse engineering methodology

### External Resources
- **cc65 Toolchain:** https://cc65.github.io/
- **6502.org Forum:** https://6502.org/
- **W65C02S Datasheet:** See datasheets/ directory
- **Visual 6502:** http://visual6502.org/

---

## 💡 How to Read These Documents

Each document follows a consistent structure designed for learning:

```text
Introduction          What we'll learn and why it's important
Prerequisites         What you should know before starting
Main Content          Concepts explained with code examples
Hands-on Exercises    Practical exercises for reinforcement
Summary               Key takeaways and what you learned
Next Steps            Where to continue your learning
```

**Tips for effective learning:**
1. **Read actively** - Have the source code open alongside documentation
2. **Take notes** - Assembly can be dense; write down key insights
3. **Experiment** - Try modifying code examples (in a safe copy!)
4. **Take breaks** - Let concepts settle before moving forward
5. **Ask questions** - Engage with 6502 communities online

---

## 🤝 Contributing to Documentation

Found a typo? Have a clearer explanation? Want to add examples?

**Documentation improvements are welcome!**

Guidelines:
- Follow the writer.prompt.md style guide
- Keep the beginner audience in mind
- Test all code examples
- Add cross-references to related docs
- Use concrete examples from the firmware

---

## 📝 Document Version History

- **v3.0** (Jan 2026) - Added comprehensive LEARNING_GUIDE.md
- **v2.0** (Jan 2026) - Complete source code documentation
- **v1.0** (Jan 2026) - Initial documentation structure

---

**Ready to start learning? 👉 [Begin with the LEARNING GUIDE](LEARNING_GUIDE.md)**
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
