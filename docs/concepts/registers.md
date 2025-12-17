# The 65C02 Registers

## Introduction

Registers are small, super-fast memory locations *inside* the CPU itself. Think of them as the "workspace" where the processor performs all its calculations.

The 65C02 has only **5 registers** - far fewer than modern processors! This simplicity makes it an excellent processor to learn assembly programming.

In this guide, we'll explore each register and see how they're used in the W65C02SXB firmware.

## Prerequisites

- Basic understanding of binary and hexadecimal numbers
- Knowledge of what a CPU is and what it does

## The Five Registers

| Register | Name | Size | Primary Purpose |
|----------|------|------|-----------------|
| **A** | Accumulator | 8 bits | Arithmetic, logic, data movement |
| **X** | Index Register X | 8 bits | Indexing, counting |
| **Y** | Index Register Y | 8 bits | Indexing, counting |
| **SP** | Stack Pointer | 8 bits | Points to top of stack |
| **P** | Processor Status | 8 bits | Holds flags (conditions) |

There's also the **Program Counter (PC)** which is 16 bits and holds the address of the next instruction to execute, but you don't access it directly like the other registers.

---

## The Accumulator (A)

### What does it do?

The **Accumulator** is the main workhorse of the 65C02. Almost all arithmetic and logic operations use it:

- Addition and subtraction
- Comparisons
- Bit manipulation (AND, OR, XOR)
- Moving data between memory locations

### How does it work?

Data flows *through* the accumulator:

1. Load a value from memory → into A
2. Perform operation → result in A
3. Store A → to memory

```text
Memory ──LDA──► [A] ──STA──► Memory
                 │
                 ▼
           Operations
           (ADC, SBC, AND, ORA...)
```

### Code Example

From the W65C02SXB firmware (`src/main.s`):

```asm
; Saving the Stack Pointer value to RAM
        tsx                     ; Transfer SP to X
        txa                     ; Transfer X to A (now A = SP value)
        sta     $7E65           ; Store A to RAM at $7E65
```

Here we see a common pattern: since you can't directly store SP to memory, we:

1. Copy SP to X (using `TSX`)
2. Copy X to A (using `TXA`)
3. Store A to memory (using `STA`)

### Key Instructions for A

| Instruction | Meaning | Example |
|-------------|---------|---------|
| `LDA` | Load A from memory | `LDA $1000` |
| `STA` | Store A to memory | `STA $1000` |
| `TAX` | Transfer A to X | `TAX` |
| `TAY` | Transfer A to Y | `TAY` |
| `TXA` | Transfer X to A | `TXA` |
| `TYA` | Transfer Y to A | `TYA` |

---

## Index Register X

### Purpose of the X Register

The **X register** is primarily used for:

- Indexing into arrays or tables
- Loop counters
- Temporary storage

### How X Indexing Works

X can be added to a base address to access different elements:

```text
Base Address + X = Effective Address
   $1000     + 3 =    $1003
```

### Using X for Loops

```asm
; Copying a block of data using X as an index
        ldx     #$00            ; Start at offset 0
copy_loop:
        lda     source,x        ; Load from source+X
        sta     dest,x          ; Store to dest+X
        inx                     ; X = X + 1
        cpx     #$10            ; Compare X with 16
        bne     copy_loop       ; If not equal, keep looping
```

### Key Instructions for X

| Instruction | Meaning | Example |
|-------------|---------|---------|
| `LDX` | Load X from memory | `LDX #$00` |
| `STX` | Store X to memory | `STX $1000` |
| `INX` | Increment X | `INX` |
| `DEX` | Decrement X | `DEX` |
| `TAX` | Transfer A to X | `TAX` |
| `TSX` | Transfer SP to X | `TSX` |

---

## Index Register Y

### Purpose of the Y Register

The **Y register** is similar to X:

- Indexing into arrays or tables
- Loop counters
- Temporary storage

### Why two index registers?

Having both X and Y allows operations like:

- Copying from one array to another (X for source, Y for destination)
- 2D table lookups
- More efficient loops

### Using X and Y Together

```asm
; Using both X and Y to copy data
        ldx     #$00            ; Source index
        ldy     #$00            ; Destination index
copy:
        lda     ($10),y         ; Load from address in $10, offset by Y
        sta     ($12),y         ; Store to address in $12, offset by Y
        iny                     ; Next byte
        dex                     ; Count down
        bne     copy            ; Continue if not done
```

---

## Stack Pointer (SP)

### Purpose of the Stack Pointer

The **Stack Pointer** keeps track of where the next free location on the stack is. The stack is used for:

- Saving return addresses during subroutine calls (`JSR`/`RTS`)
- Temporarily saving register values (`PHA`, `PHP`)
- Passing parameters to subroutines

### How the Stack Works

The stack lives in page 1 of memory ($0100-$01FF). SP points to the *next free location*:

```text
          ┌─────────┐ $01FF
          │ (used)  │
          ├─────────┤
          │ (used)  │
          ├─────────┤
   SP ──► │ (free)  │ ◄── Next PUSH goes here
          ├─────────┤
          │ (free)  │
          └─────────┘ $0100
```

- **PUSH** decrements SP, then stores
- **PULL** loads, then increments SP

### Stack Operations in Firmware

From the firmware's CPU state save routine:

```asm
; Save all registers to known RAM locations
        pha                     ; Push A to stack
        phx                     ; Push X to stack (65C02 only!)
        phy                     ; Push Y to stack (65C02 only!)
        php                     ; Push Processor status to stack
        
        ; Now the stack contains: [old A] [old X] [old Y] [old P]
        
        tsx                     ; Get current SP into X
        stx     $7E65           ; Save SP value to RAM
```

### Key Instructions for SP

| Instruction | Meaning |
|-------------|---------|
| `PHA` | Push A to stack |
| `PLA` | Pull A from stack |
| `PHX` | Push X to stack (65C02) |
| `PLX` | Pull X from stack (65C02) |
| `PHY` | Push Y to stack (65C02) |
| `PLY` | Pull Y from stack (65C02) |
| `PHP` | Push Processor status |
| `PLP` | Pull Processor status |
| `TSX` | Transfer SP to X |
| `TXS` | Transfer X to SP |

---

## Processor Status Register (P)

### Purpose of the Status Register

The **Processor Status** register contains 8 flags that record the result of the last operation:

```text
  Bit 7  6  5  4  3  2  1  0
      N  V  -  B  D  I  Z  C
      │  │     │  │  │  │  │
      │  │     │  │  │  │  └─ Carry
      │  │     │  │  │  └──── Zero
      │  │     │  │  └─────── Interrupt Disable
      │  │     │  └────────── Decimal Mode
      │  │     └───────────── Break (software interrupt)
      │  └─────────────────── oVerflow
      └────────────────────── Negative
```

### The Most Important Flags

| Flag | Name | Set When |
|------|------|----------|
| **Z** | Zero | Result is zero |
| **N** | Negative | Result has bit 7 set |
| **C** | Carry | Arithmetic overflow/borrow |
| **V** | Overflow | Signed arithmetic overflow |
| **I** | Interrupt | Interrupts are disabled |

### Conditional Branching with Flags

```asm
; Using flags for conditional branching
        lda     $7E00           ; Load value
        beq     is_zero         ; Branch if Zero flag set (A = 0)
        bmi     is_negative     ; Branch if Negative flag set (A >= $80)
        ; ... value is positive and non-zero
        
is_zero:
        ; ... handle zero case
        
is_negative:
        ; ... handle negative case
```

### Code Example from Firmware

```asm
SAVE_CPU_STATE:
        php                     ; Save Processor Status to stack
        ; ... later ...
        pla                     ; Get saved P from stack into A
        sta     $7E66           ; Store to RAM at $7E66
```

This saves the exact state of all flags at a specific moment, which is crucial for debugging and state restoration.

---

## Summary

| Register | Size | Main Use | Save To Memory |
|----------|------|----------|----------------|
| A | 8-bit | Calculations | `STA address` |
| X | 8-bit | Indexing | `STX address` |
| Y | 8-bit | Indexing | `STY address` |
| SP | 8-bit | Stack tracking | `TSX` then `STX` |
| P | 8-bit | Condition flags | `PHP` then `PLA` then `STA` |

### Key Takeaways

1. **The Accumulator (A)** is central to almost everything
2. **X and Y** are for indexing and counting
3. **SP** manages the stack automatically, but you can read/set it
4. **P (flags)** let you make decisions based on results
5. The 65C02 added `PHX`, `PLX`, `PHY`, `PLY` - very convenient!

---

## Next Steps

- Learn about [The Stack](stack.md) to understand how JSR/RTS work
- Explore [Addressing Modes](addressing-modes.md) to see all the ways to access memory
- Read [Memory Map](../architecture/memory-map.md) to see where everything lives

---

## Hands-on Exercise

Look at the `SAVE_CPU_STATE` routine in `src/main.s`. Can you trace:

1. Which registers are saved first?
2. Where in RAM is each register value stored?
3. Why is the P register saved/restored using the stack?

*Hint: The processor status is saved to RAM location $7E66!*
