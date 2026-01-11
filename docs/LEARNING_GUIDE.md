# W65C02SXB Firmware Learning Guide

**📚 A Complete Journey from Beginner to Firmware Expert**

Welcome! This guide will take you on a structured journey through the W65C02SXB hardware and firmware. Whether you're new to assembly language or returning to 6502 programming after years, this guide provides a clear path from fundamentals to mastery.

---

## 🎯 What You'll Learn

By the end of this guide, you will:

- **Understand** the W65C02SXB hardware architecture
- **Read** and comprehend 65C02 assembly code
- **Trace** firmware execution from power-on to command processing
- **Explain** how the monitor communicates via USB
- **Analyze** real-world interrupt handling and state management
- **Apply** these concepts to your own 6502 projects

---

## 👤 Who This Guide Is For

**You are in the right place if you:**

- Have basic programming experience (any language)
- Are curious about how computers work at the hardware level
- Want to learn assembly language through a practical example
- Own a W65C02SXB board or want to understand its firmware
- Enjoy retro computing and embedded systems

**Prerequisites:** Basic understanding of:

- Hexadecimal and binary numbers
- Programming concepts (variables, functions, loops)
- Reading technical documentation

**No prior assembly experience required!** We'll build from the ground up.

---

## 📖 How to Use This Guide

### Learning Approach

This is **not** a reference manual to skim. It's a **structured course** designed to build knowledge progressively. Each chapter depends on concepts from previous chapters.

**Recommended approach:**

1. **Read sequentially** - Start with Part I, proceed in order
2. **Code along** - Open the source files and follow along
3. **Take breaks** - Assembly can be dense; digest one chapter at a time
4. **Experiment** - Try modifying code examples (in a safe copy!)
5. **Revisit** - Some concepts click better the second time

### Time Investment

| Part | Estimated Time | Difficulty |
| ------ | ---------------- | ------------ |
| Part I: Foundations | 4-6 hours | ⭐ Beginner |
| Part II: The Firmware | 6-8 hours | ⭐⭐ Intermediate |
| Part III: Hardware | 4-6 hours | ⭐⭐ Intermediate |
| Part IV: Advanced Topics | 6-8 hours | ⭐⭐⭐ Advanced |

**Total:** ~20-30 hours to complete (spread over 4-6 weeks)

---

## 📚 The Learning Path

## **Part I: Foundations - Understanding the Basics**

*Building blocks of 6502 programming*

### Chapter 1: The Big Picture

**Goal:** Understand what the W65C02SXB is and how this project works

📄 Start with: [Project README](../README.md) (10 min)

- What is the W65C02SXB board?
- What firmware are we studying?
- How was it reverse-engineered?

📄 Then read: [Hardware Overview](../HARDWARE.md) (20 min)

- Board components and chips
- Memory map at a glance
- I/O addressing

**Key Takeaway:** The W65C02SXB is a development board with a 65C02 CPU, 32KB RAM, 128KB Flash ROM (4 banks), and USB communication via an FT245RL chip.

---

### Chapter 2: The 65C02 Registers

**Goal:** Learn the CPU's "workspace" - its internal registers

📄 Read: [concepts/registers.md](concepts/registers.md) (30 min)

- Accumulator (A) - The main workhorse
- Index registers (X, Y) - Counters and pointers
- Stack Pointer (SP) - Where the stack lives
- Program Counter (PC) - Where we are in code
- Processor Status (P) - CPU flags

**Hands-on:** Open [src/main.s](../src/main.s) and find examples of:

```asm
lda  #$01    ; Load A with immediate value
sta  $7E0B   ; Store A to memory
ldx  #$FF    ; Load X with $FF
```

**Key Takeaway:** The 65C02 has only 5 registers. Most operations work through the Accumulator (A).

---

### Chapter 3: Memory and Addressing

**Goal:** Understand how the CPU accesses RAM, ROM, and I/O

📄 Read: [architecture/memory-map.md](architecture/memory-map.md) (20 min)

- RAM: $0000-$7FFF (32KB)
- I/O: $7F80-$7FEF (chips mapped to memory)
- ROM: $8000-$FFFF (code and data)

📄 Then: [concepts/addressing-modes.md](concepts/addressing-modes.md) (40 min)

- Immediate: `LDA #$42` (load the value $42)
- Zero Page: `LDA $00` (load from address $00)
- Absolute: `LDA $8000` (load from address $8000)
- Indexed: `LDA $8000,X` (load from $8000 + X)
- Indirect: `JMP ($FFFC)` (jump to address stored at $FFFC)

**Hands-on:** In [src/monitor.s](../src/monitor.s), find the sync loop at L81A9:

```asm
L81AB:  lda     $00,x           ; Zero-page indexed addressing
        sta     $7E14,x         ; Absolute indexed addressing
```

**Key Takeaway:** Different addressing modes determine how the CPU finds the data it needs.

---

### Chapter 4: The Stack - Your Safety Net

**Goal:** Master the stack for subroutine calls and interrupts

📄 Read: [concepts/stack.md](concepts/stack.md) (30 min)

- What is the stack? (LIFO - Last In, First Out)
- `PHA`/`PLA` - Push/Pull Accumulator
- `JSR`/`RTS` - Jump to Subroutine / Return
- Stack Pointer ($01FF down to $0100)

📄 Then: [walkthroughs/cpu-state-save.md](walkthroughs/cpu-state-save.md) (30 min)

- How SAVE_CPU_STATE preserves all registers
- Stack inspection for BRK detection

**Hands-on:** Trace this sequence in [src/main.s](../src/main.s):

```asm
RESET_HANDLER:
        jsr     SAVE_CPU_STATE   ; Pushes return address to stack
        jmp     $81A9            ; Doesn't use stack (direct jump)
```

**Key Takeaway:** The stack enables subroutines (functions) and is critical for interrupt handling.

---

### Chapter 5: Zero Page - The Fast Lane

**Goal:** Learn why zero page is special and how firmware uses it

📄 Read: [concepts/zero-page.md](concepts/zero-page.md) (20 min)

- Faster access (fewer CPU cycles)
- Smaller instruction encoding (saves ROM space)
- Firmware usage at $00-$04 (shadowed at $7E14-$7E18)

**Hands-on:** In [src/monitor.s](../src/monitor.s):

```asm
L81A9:  ldx     #$04
L81AB:  lda     $00,x           ; Read zero-page $00-$04
        sta     $7E14,x         ; Save to shadow RAM
```

**Key Takeaway:** Zero page ($00-$FF) is the 65C02's "fast memory" - use it wisely!

---

### Chapter 6: Memory-Mapped I/O

**Goal:** Understand how software controls hardware

📄 Read: [concepts/memory-mapped-io.md](concepts/memory-mapped-io.md) (25 min)

- Hardware chips appear as memory addresses
- Writing to I/O addresses controls hardware
- Reading from I/O addresses gets hardware status

**Example from firmware:** VIA2 at $7FE0-$7FEF

```asm
lda  $7FE0    ; Read VIA2 Port B (USB status)
sta  $7FE1    ; Write to VIA2 Port A (USB data)
```

**Key Takeaway:** On the 6502, there's no special I/O instructions - it's all memory access!

---

**🎓 Part I Complete!** You now understand:

- ✅ 65C02 registers and their roles
- ✅ Memory layout and addressing modes
- ✅ The stack and subroutine calls
- ✅ Zero page optimization
- ✅ Memory-mapped I/O concept

**Next:** Part II - Dive into the actual firmware execution!

---

## **Part II: The Firmware - How It All Works**

*Following the code from power-on to command execution*

### Chapter 7: Power-On - The Reset Sequence

**Goal:** Understand what happens when you turn on the board

📄 Read: [architecture/boot-sequence.md](architecture/boot-sequence.md) (20 min)

- CPU reads reset vector at $FFFC
- Jumps to RESET_HANDLER at $8115
- Initializes system

📄 Then: [walkthroughs/reset-handler.md](walkthroughs/reset-handler.md) (45 min)

- **Step-by-step walkthrough** of RESET_HANDLER
- CPU type detection (NMOS vs CMOS)
- Interrupt vector initialization
- Hardware setup

**Hands-on:** Open [src/main.s](../src/main.s) and follow along:

```asm
RESET_HANDLER:              ; Entry point at $8115
        jsr  SAVE_CPU_STATE ; Save registers, detect CPU type
        jmp  $81A9          ; Jump to monitor loop
```

**Key Takeaway:** The reset sequence sets up the entire system before entering the monitor loop.

---

### Chapter 8: CPU State Management

**Goal:** Learn how firmware saves and restores CPU state

📄 Deep dive: [walkthroughs/cpu-state-save.md](walkthroughs/cpu-state-save.md) (60 min)

- Saving all registers to $7E00-$7E13
- The clever WAI instruction test for CPU detection
- Why this matters for debugging

**Code study:** [src/main.s](../src/main.s) lines 121-223

```asm
SAVE_CPU_STATE:
        php                  ; Save processor status
        pha                  ; Save accumulator
        ; ... saves X, Y, SP, PC ...
        ; WAI instruction test for CPU type
        stx  $7E10          ; Store result: 0=NMOS, 1=65C02
```

**Key Takeaway:** Preserving CPU state enables single-stepping, breakpoints, and resuming user code.

---

### Chapter 9: Interrupts - When Hardware Demands Attention

**Goal:** Master interrupt handling: IRQ, NMI, and BRK

📄 Read: [concepts/interrupts.md](concepts/interrupts.md) (35 min)

- What triggers interrupts
- Hardware vs software interrupts
- Interrupt priority

📄 Then: [architecture/interrupt-flow.md](architecture/interrupt-flow.md) (30 min)

- Indirect interrupt vectors ($7E70, $7E72)
- Why use indirection? (runtime handler replacement)

**Code study:** [src/interrupts.s](../src/interrupts.s)

```asm
; IRQ/BRK Entry at $8404
inc   $7E11              ; Increment nesting counter
pha                      ; Save A
phx                      ; Save X
tsx                      ; Get stack pointer
lda   $0103,x            ; Read stacked P register
and   #$10               ; Test B flag (bit 4)
bne   L8419              ; Branch if BRK
```

**Key Takeaway:** Interrupts let hardware (or BRK instruction) pause execution and run special handlers.

---

### Chapter 10: The Monitor Loop - Waiting for Commands

**Goal:** Understand the main firmware loop

📄 Read: [architecture/monitor-commands.md](architecture/monitor-commands.md) (30 min)

- Overview of all 10 commands (0-9)
- Command protocol structure

**Code study:** [src/monitor.s](../src/monitor.s) - The sync loop at L81A9

```asm
L81B3:  jsr   L84CB           ; Receive byte via USB
L81B6:  cmp   #$55            ; First sync byte?
        bne   L81B3           ; No, keep waiting
        jsr   L84CB           ; Receive next byte
        cmp   #$AA            ; Second sync byte?
        bne   L81B6           ; No, restart
        lda   #$CC            ; Send acknowledge
        jsr   L84F0           ; Via USB
```

**Key Takeaway:** The monitor waits for the sync pattern ($55, $AA), acknowledges with $CC, then dispatches commands.

---

### Chapter 11: Command Dispatch - The Jump Table Trick

**Goal:** Learn how commands are dispatched efficiently

📄 Study: [src/monitor.s](../src/monitor.s) lines 76-119

- Command validation (must be 0-9)
- Jump table at $81E1-$81F4 (10 addresses)
- The clever RTS trick for dispatch

**Code analysis:**

```asm
jsr   L84CB           ; Get command byte
sec
sbc   #$00            ; Clear carry
cmp   #$0A            ; Valid command (0-9)?
bcs   L81B3           ; No, restart
asl   a               ; Multiply by 2 (table has 16-bit words)
tax                   ; Use as index
lda   #$81            ; Push return address
pha                   ; High byte
lda   #$B2            ; Low byte ($81B3-1)
pha
lda   L81E2,x         ; Push handler address
pha                   ; High byte
lda   L81E1,x         ; Low byte (minus 1)
pha
rts                   ; "Return" to handler!
```

**Key Takeaway:** The RTS trick uses the stack to jump to command handlers efficiently.

---

### Chapter 12: Command Handlers Deep Dive

**Goal:** Analyze actual command implementations

📄 Reference: [COMMANDS_OVERVIEW.md](COMMANDS_OVERVIEW.md) (quick lookup)

**Focus commands to study:**

1. **Command 3: Read Memory** ([src/commands.s](../src/commands.s) at $82AF)
   - Receives 24-bit address (bank + offset)
   - Reads requested bytes
   - Sends data via USB

2. **Command 5: Execute Code** ([src/commands.s](../src/commands.s) at $8398)
   - Restores saved CPU state
   - Uses RTI to "return" to user code
   - How debugging/single-stepping works

**Hands-on:** Trace Command 3 byte-by-byte, noting USB I/O operations.

**Key Takeaway:** Each command is a complete mini-program handling specific monitor operations.

---

**🎓 Part II Complete!** You now understand:

- ✅ Reset sequence and initialization
- ✅ CPU state save/restore mechanisms
- ✅ Interrupt handling (IRQ, NMI, BRK)
- ✅ Monitor sync loop protocol
- ✅ Command dispatch mechanism
- ✅ Individual command implementations

**Next:** Part III - How firmware talks to hardware!

---

## **Part III: Hardware - Talking to the Outside World**

*Understanding peripheral chips and protocols*

### Chapter 13: The VIA - Versatile Interface Adapter

**Goal:** Master the W65C22 VIA chip

📄 Read: [hardware/via-overview.md](hardware/via-overview.md) (40 min)

- What is a VIA? (parallel I/O + timers + shift register)
- Register map at $7FC0 (VIA1) and $7FE0 (VIA2)
- Port A vs Port B
- Data Direction Registers (DDR)

**VIA Registers Quick Reference:**

```
$7FE0  ORB/IRB    Port B data
$7FE1  ORA/IRA    Port A data
$7FE2  DDRB       Port B direction (0=input, 1=output)
$7FE3  DDRA       Port A direction
$7FEC  PCR        Peripheral Control (ROM banking!)
```

**Hands-on:** Study VIA2 initialization in [src/via2.s](../src/via2.s):

```asm
lda   #$00
sta   $7FEB       ; ACR: disable latching
sta   $7FEC       ; PCR: CA1/CB1 low
lda   #$18
sta   $7FE0       ; DDRB: bits 3,4 output
```

**Key Takeaway:** The VIA is a swiss-army knife for I/O - it handles USB, ROM banking, and more.

---

### Chapter 14: USB Communication - The FT245RL FIFO

**Goal:** Understand USB protocol implementation

📄 Read: [hardware/usb-fifo.md](hardware/usb-fifo.md) (45 min)

- FT245RL chip overview (NOT a UART!)
- Parallel FIFO protocol
- Control signals: TXE#, RXF#, WR, RD#

📄 Then: [walkthroughs/usb-communication.md](walkthroughs/usb-communication.md) (60 min)

- **USB_RECEIVE_BYTE** routine analysis
- **USB_SEND_BYTE** routine analysis
- Timing requirements (tRD, tWR setup times)

**Code study:** [src/via2.s](../src/via2.s) - L84CB and L84F0

```asm
; USB_RECEIVE_BYTE at $84CB
lda   #$00
sta   $7FE3           ; Port A = input
lda   #$02            ; RXF# mask (bit 1)
L84D2:
bit   $7FE0           ; Test Port B
bne   L84D2           ; Wait until RXF# low
; ... read data with RD# strobe ...
```

**Key Takeaway:** USB communication requires precise timing and careful port direction management.

---

### Chapter 15: ROM Banking - Accessing All 128KB

**Goal:** Learn how firmware switches between ROM banks

📄 Read: [hardware/rom-banking.md](hardware/rom-banking.md) (30 min)

- 4 banks × 32KB = 128KB Flash
- Bank selection via VIA2 PCR bits CA1/CB1
- PCR shadow at $7E1C

**Bank Selection Table:**

```
CA1  CB1  Bank  Address Range
 0    0     0    $00000-$07FFF
 0    1     1    $08000-$0FFFF
 1    0     2    $10000-$17FFF
 1    1     3    $18000-$1FFFF  ← WDC firmware (default)
```

**Code study:** [src/via2.s](../src/via2.s) - L8529 and L8530

```asm
L8529:  lda  $7FEC        ; Save PCR
        sta  $7E1C        ; To shadow
        rts

L8530:  lda  $7E1C        ; Restore PCR
        sta  $7FEC        ; From shadow
        rts
```

**Key Takeaway:** Banking allows 128KB code/data in a 64KB address space - critical for large programs.

---

### Chapter 16: Flash Programming (Advanced)

**Goal:** Understand how firmware writes to Flash ROM

📄 Read: [hardware/flash-programming.md](hardware/flash-programming.md) (40 min)

- SST39SF040 Flash chip commands
- Erase sequence (sector/chip)
- Program sequence (byte write)
- Bank switching during Flash operations

**⚠️ Warning:** Flash programming is advanced and can brick your board if done incorrectly!

**Key Takeaway:** Flash programming uses special command sequences and requires careful timing.

---

### Chapter 17: Other Peripherals (Overview)

**Goal:** Quick understanding of PIA and ACIA

📄 Skim: [hardware/pia-overview.md](hardware/pia-overview.md) (15 min)

- W65C21 PIA at $7FA0
- Similar to VIA but simpler (2 ports, no timers)

📄 Skim: [hardware/acia-overview.md](hardware/acia-overview.md) (15 min)

- W65C51N ACIA at $7F80
- Serial UART (not used by firmware - USB is primary)

**Key Takeaway:** The board has multiple I/O options, though firmware
primarily uses VIA2 for USB.

---

**🎓 Part III Complete!** You now understand:

- ✅ VIA chip architecture and usage
- ✅ FT245RL USB FIFO protocol
- ✅ ROM banking mechanism
- ✅ Flash programming basics
- ✅ Other peripheral chips (PIA, ACIA)

**Next:** Part IV - Advanced topics and mastery!

---

## **Part IV: Advanced Topics - Becoming an Expert**

*Deep dives and advanced techniques*

### Chapter 18: Timing and Performance

**Goal:** Understand cycle counts and optimization

**Topics:**

- CPU cycle counting (instructions take 2-7 cycles)
- Delay loops analysis ([src/via2.s](../src/via2.s) - L851E)
- Why NOPs matter in USB communication (tRD/tWR timing)

**Code study:** Analyze this delay loop

```asm
L851E:  phx                ; 3 cycles
        ldx  #$00          ; 2 cycles
L8521:  dex                ; 2 cycles
        bne  L8521         ; 3 cycles (branch taken)
                           ; Total inner: 256 × 5 = 1280 cycles
        plx                ; 4 cycles
        dex                ; 2 cycles
        bne  L851E         ; 3 cycles
        rts                ; 6 cycles
```

**At 4MHz:** Each cycle = 250ns, so inner loop = 320µs

**Key Takeaway:** Understanding timing is crucial for hardware communication and optimization.

---

### Chapter 19: Debugging Techniques

**Goal:** Learn how to debug 65C02 programs

**Topics:**

- Using BRK instruction for breakpoints
- Single-stepping via Command 5
- CPU state inspection ($7E00-$7E13)
- Common bugs and how to find them

**Hands-on:** Set up a hypothetical debugging session:

1. User code hits BRK
2. Firmware saves state
3. Host reads registers via Command 4
4. Host can modify memory, resume with Command 5

**Key Takeaway:** The monitor provides a complete debugging environment via USB commands.

---

### Chapter 20: Binary Reverse Engineering

**Goal:** Understand how this project was created

📄 Read: [../AGENTS.md](../AGENTS.md) (30 min)

- da65 disassembler workflow
- Identifying code vs data
- Label naming and preservation
- Binary verification (MD5 checksums)

📄 Then: [architecture/module-architecture.md](
architecture/module-architecture.md) (20 min)

- How the firmware is split into focused modules
- Where to find reset/monitor/USB/banking code
- How ca65 imports/exports connect the modules

**Key Takeaway:** Reverse engineering requires patience, careful analysis, and frequent verification.

---

### Chapter 21: Code Quality and Documentation

**Goal:** Learn to write maintainable assembly code

**Topics:**

- Comment style (block headers + inline comments)
- Consistent naming conventions
- Modular organization
- Hardware abstraction

**Example from firmware:**

```asm
;===============================================================================
; USB_SEND_BYTE - Send byte via FT245RL USB FIFO
;===============================================================================
; Inputs:
;   A = Byte to send
; Outputs:
;   A = Verified byte (read-back)
; Modifies:
;   A, X, Flags
; Description:
;   Waits for TXE# low, writes data, strobes WR. Timing-critical.
;===============================================================================
```

**Key Takeaway:** Good documentation is as important as good code - especially in assembly!

---

### Chapter 22: Your Own Projects

**Goal:** Apply what you've learned to new projects

**Project Ideas:**

1. **Custom Command:** Add Command 10 for a new feature
2. **Blink LED:** Use VIA1 to blink an LED at 1Hz
3. **Serial Communication:** Implement ACIA-based terminal
4. **User Program:** Write a program that uses the monitor for debugging
5. **XMODEM:** Implement file transfer protocol

**Resources:**

- cc65 toolchain documentation
- W65C02S datasheet
- VIA/PIA datasheets
- Online 6502 communities

**Key Takeaway:** The best way to learn is by doing - start small, iterate, experiment!

---

**🎓 Part IV Complete!** You are now:

- ✅ Expert in W65C02SXB firmware operation
- ✅ Proficient in 65C02 assembly programming
- ✅ Understanding of hardware-software interaction
- ✅ Capable of debugging and extending the firmware
- ✅ Ready to create your own 6502 projects!

---

## 🎉 Congratulations

You've completed the W65C02SXB Firmware Learning Guide!

### What You've Accomplished

- **Mastered** 65C02 assembly language fundamentals
- **Understood** complete firmware architecture from reset to commands
- **Analyzed** real-world hardware communication (USB, VIA, ROM banking)
- **Studied** ~1500 lines of documented firmware source code
- **Learned** reverse engineering and debugging techniques

### Next Steps

1. **Build Something:** Start your own 6502 project
2. **Contribute:** Improve this documentation or add examples
3. **Teach:** Help others learn what you now know
4. **Explore:** Study other 6502 systems (C64, Apple II, NES)

### Additional Resources

- **cc65 Manual:** <https://cc65.github.io/doc/>
- **6502.org:** Community forums and resources
- **Easy 6502:** Interactive tutorial (learn6502.com)
- **Visual 6502:** CPU simulator with animations

---

## 📋 Quick Reference Cheat Sheet

### Essential Instructions

```
LDA  - Load Accumulator       STA  - Store Accumulator
LDX  - Load X                  STX  - Store X
LDY  - Load Y                  STY  - Store Y
PHA  - Push A to Stack         PLA  - Pull A from Stack
JSR  - Jump to Subroutine      RTS  - Return from Subroutine
JMP  - Jump (no return)        BRK  - Software Interrupt
```

### Memory Map Summary

```
$0000-$7FFF  RAM (32KB)
$7E00-$7E13  CPU state save area
$7F80-$7F8F  ACIA (serial)
$7FA0-$7FAF  PIA (parallel)
$7FC0-$7FCF  VIA1 (general I/O)
$7FE0-$7FEF  VIA2 (USB + banking)
$8000-$FFFF  ROM (32KB window)
```

### USB Protocol

```
1. Host sends: $55 (sync 1)
2. Host sends: $AA (sync 2)
3. Device sends: $CC (ack)
4. Host sends: $00-$09 (command)
5. Command executes
6. Return to step 1
```

---

**Happy hacking! May your assembler never throw errors.** 🚀

*Last updated: January 11, 2026*
