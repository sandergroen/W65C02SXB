# Addressing Modes

## Introduction

When you write an instruction like `LDA $1000`, how does the CPU know where to
find the data? The answer is **addressing modes**—they tell the CPU exactly
how to calculate the memory address for each instruction.

Think of addressing modes as different ways to give directions:

- **Immediate**: "Here's the actual value: 42"
- **Absolute**: "Go to address $1000"
- **Indexed**: "Go to address $1000, then add 5"
- **Indirect**: "Go to address $10, read the address stored there, go there"

The 65C02 has 13 addressing modes. Mastering them is the key to reading and
writing assembly fluently.

```text
┌─────────────────────────────────────────────────────────────┐
│                 Addressing Mode Categories                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  IMMEDIATE          DATA IS IN THE INSTRUCTION               │
│     #$42            ─────────────────────────                │
│                                                              │
│  DIRECT             DATA IS AT A SPECIFIC ADDRESS            │
│     $42             Zero Page (1 byte address)               │
│     $1234           Absolute (2 byte address)                │
│                                                              │
│  INDEXED            ADDRESS + INDEX REGISTER                 │
│     $42,X           Zero Page + X                            │
│     $1234,Y         Absolute + Y                             │
│                                                              │
│  INDIRECT           ADDRESS POINTS TO ANOTHER ADDRESS        │
│     ($42)           Pointer in Zero Page                     │
│     ($42,X)         Indexed-Indirect                         │
│     ($42),Y         Indirect-Indexed                         │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

Before reading this guide, you should understand:

- [65C02 Registers](registers.md) - A, X, Y and their purposes
- [Zero Page](zero-page.md) - Why $00-$FF is special
- Hexadecimal notation ($00-$FFFF)

---

## Implied and Accumulator Modes

These are the simplest modes—no address needed at all.

### Implied Mode

The instruction operates on a specific register or performs a fixed action.
No operand is specified.

```asm
;===============================================================================
; Implied Addressing - No operand
;===============================================================================
        SEI                     ; Set Interrupt Disable flag
        CLI                     ; Clear Interrupt Disable flag
        CLD                     ; Clear Decimal mode
        INX                     ; Increment X
        DEY                     ; Decrement Y
        TAX                     ; Transfer A to X
        RTS                     ; Return from Subroutine
        NOP                     ; No Operation
```

**From the firmware** ([src/main.s](../../src/main.s)):

```asm
@continue:
        sei                             ; Disable interrupts
        cld                             ; Clear decimal mode
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 1 | 2 | `INX` |

### Accumulator Mode

The instruction operates on the Accumulator register.

```asm
;===============================================================================
; Accumulator Addressing - Operates on A
;===============================================================================
        ASL                     ; Shift A left (same as ASL A)
        LSR                     ; Shift A right
        ROL                     ; Rotate A left through carry
        ROR                     ; Rotate A right through carry
        INC                     ; Increment A (65C02 only)
        DEC                     ; Decrement A (65C02 only)
```

**65C02 Enhancement:**

```asm
        INC                     ; 65C02: Increment A (implied)
        INC $10                 ; Increment memory at $10
```

The original 6502 could only INC/DEC memory, not the accumulator.

| Bytes | Cycles | Example |
|-------|--------|---------|
| 1 | 2 | `ASL` |

---

## Immediate Mode

The data value is included directly in the instruction. Identified by the
`#` symbol.

```text
Immediate Mode:
┌────────────┬────────────┐
│   Opcode   │   Value    │
│    $A9     │    $42     │     LDA #$42
└────────────┴────────────┘
                  ↑
           This IS the data
```

### How It Works

The byte immediately following the opcode is the value to use—not an address.

```asm
;===============================================================================
; Immediate Addressing - Value in instruction
;===============================================================================
        LDA #$42                ; Load $42 into A
        LDX #$00                ; Load 0 into X
        LDY #$FF                ; Load 255 into Y
        CMP #$0A                ; Compare A with 10
        AND #$0F                ; AND A with %00001111 (mask low nibble)
        ORA #$80                ; OR A with %10000000 (set high bit)
```

**From the firmware:**

```asm
        lda     #$01                    ; Load immediate value 1
        sta     $7E0B                   ; Store to memory
```

### Using Symbols with Immediate

```asm
;===============================================================================
; Immediate with High/Low Byte Operators
;===============================================================================
BUFFER  = $1234

        LDA #<BUFFER            ; Load low byte: #$34
        STA $10
        LDA #>BUFFER            ; Load high byte: #$12
        STA $11
```

The `<` operator extracts the low byte, `>` extracts the high byte.

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 2 | `LDA #$42` |

---

## Zero Page Mode

Access memory in the first 256 bytes ($0000-$00FF) using only a 1-byte address.

```text
Zero Page Mode:
┌────────────┬────────────┐
│   Opcode   │  ZP Addr   │
│    $A5     │    $10     │     LDA $10
└────────────┴────────────┘
                  ↓
        Accesses $0010 in memory
```

### Why Zero Page?

- **Smaller**: 2 bytes instead of 3
- **Faster**: 1 fewer cycle than absolute
- **Required**: For indirect addressing modes

```asm
;===============================================================================
; Zero Page Addressing - Fast access to $00-$FF
;===============================================================================
        LDA $10                 ; Load from $0010 (3 cycles)
        STA $20                 ; Store to $0020
        INC $30                 ; Increment value at $0030
        BIT $40                 ; Test bits at $0040
```

**Compare with Absolute:**

```asm
        LDA $10                 ; Zero Page: 2 bytes, 3 cycles
        LDA $0010               ; Absolute:  3 bytes, 4 cycles
        ; Same result, but Zero Page is smaller and faster!
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 3 (load), 5 (store+modify) | `LDA $10` |

---

## Zero Page Indexed: ,X and ,Y

Add an index register to the Zero Page address.

```text
Zero Page,X Mode:
┌────────────┬────────────┐
│   Opcode   │  ZP Addr   │
│    $B5     │    $10     │     LDA $10,X
└────────────┴────────────┘
                  ↓
        Address = $10 + X (wraps within $00-$FF)
```

### Zero Page,X

```asm
;===============================================================================
; Zero Page,X - Address + X register
;===============================================================================
        LDX #$05
        LDA $10,X               ; Load from $0015 ($10 + $05)
        STA $20,X               ; Store to $0025 ($20 + $05)
        
; Loop through Zero Page array:
        LDX #$00
@loop:
        LDA $50,X               ; Access $50, $51, $52...
        INX
        CPX #$10
        BNE @loop
```

### Zero Page,Y (Limited Use)

Only `LDX` and `STX` support Zero Page,Y:

```asm
;===============================================================================
; Zero Page,Y - Only with LDX/STX
;===============================================================================
        LDY #$03
        LDX $10,Y               ; Load X from $0013
        STX $20,Y               ; Store X to $0023
```

### Important: Zero Page Wrap-Around

The address wraps within Zero Page—it never goes to Page 1:

```asm
        LDX #$10
        LDA $F5,X               ; $F5 + $10 = $105 → Wraps to $05!
                                ; Accesses $0005, NOT $0105
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 4 | `LDA $10,X` |

---

## Absolute Mode

Access any address in the 64KB memory space using a full 16-bit address.

```text
Absolute Mode:
┌────────────┬────────────┬────────────┐
│   Opcode   │  Low Byte  │ High Byte  │
│    $AD     │    $00     │    $7F     │     LDA $7F00
└────────────┴────────────┴────────────┘
                        ↓
              Accesses $7F00 in memory
```

### Absolute Address Format

The address is stored in **little-endian** format (low byte first):

```asm
;===============================================================================
; Absolute Addressing - Full 16-bit address
;===============================================================================
        LDA $7F00               ; Load from RAM/I/O
        STA $8000               ; Store to ROM area (Flash)
        JMP $8115               ; Jump to address
        JSR $8476               ; Call subroutine
```

**From the firmware:**

```asm
        stz     $7E1A                   ; Store zero to $7E1A
        stz     $7E19                   ; Store zero to $7E19
        stx     $7E02                   ; Save X to $7E02
        sty     $7E04                   ; Save Y to $7E04
```

### Use Cases

- Accessing I/O chips ($7F80-$7FEF)
- Reading/writing to known RAM locations
- Calling subroutines (JSR)
- Jumping to fixed addresses (JMP)

| Bytes | Cycles | Example |
|-------|--------|---------|
| 3 | 4 (load), 6 (store+modify) | `LDA $1234` |

---

## Absolute Indexed: ,X and ,Y

Add an index register to the absolute address.

```text
Absolute,X Mode:
┌────────────┬────────────┬────────────┐
│   Opcode   │  Low Byte  │ High Byte  │
│    $BD     │    $00     │    $10     │     LDA $1000,X
└────────────┴────────────┴────────────┘
                        ↓
              Address = $1000 + X
```

### Absolute Indexed Examples

```asm
;===============================================================================
; Absolute,X and Absolute,Y
;===============================================================================
        LDX #$05
        LDA $1000,X             ; Load from $1005
        STA $2000,X             ; Store to $2005
        
        LDY #$0A
        LDA $3000,Y             ; Load from $300A
        STA $4000,Y             ; Store to $400A
```

### Page Boundary Crossing

If adding the index crosses a page boundary, an extra cycle is needed:

```asm
        LDX #$10
        LDA $10F0,X             ; $10F0 + $10 = $1100 (page boundary crossed!)
                                ; Takes 5 cycles instead of 4
```

### Practical Example: String Output

```asm
;===============================================================================
; Print String Using Absolute,X
;===============================================================================
print_string:
        LDX #$00
@loop:
        LDA message,X           ; Get character
        BEQ @done               ; Zero = end of string
        JSR send_char           ; Output character
        INX
        BRA @loop
@done:
        RTS
        
message:
        .asciiz "Hello, World!"
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 3 | 4+ (load), 5+ (store) | `LDA $1000,X` |

*The `+` indicates possible extra cycle for page crossing.*

---

## Indirect Mode (JMP Only)

Jump to an address stored in memory. Only `JMP` uses this mode.

```text
Indirect Mode:
┌────────────┬────────────┬────────────┐
│   Opcode   │  Low Byte  │ High Byte  │
│    $6C     │    $70     │    $7E     │     JMP ($7E70)
└────────────┴────────────┴────────────┘
           ↓
   Read address from $7E70-$7E71
           ↓
   Jump to that address
```

### Indirect JMP Explained

```asm
;===============================================================================
; Indirect JMP - Jump through pointer
;===============================================================================
; If $7E70 contains $04 and $7E71 contains $84:
        JMP ($7E70)             ; Jumps to $8404
```

**From the firmware** - This is how interrupt vectors work:

```asm
IRQ_HANDLER:
        jmp     ($7E70)                 ; Jump via RAM vector

NMI_HANDLER:
        jmp     ($7E72)                 ; Jump via RAM vector
```

This allows the interrupt handler address to be changed at runtime!

### Creating Jump Tables

```asm
;===============================================================================
; Jump Table Example
;===============================================================================
jump_table:
        .word   routine_0       ; $8100
        .word   routine_1       ; $8120
        .word   routine_2       ; $8140

dispatch:
        ; X contains routine number (0, 1, or 2) × 2
        LDA jump_table,X
        STA $10
        LDA jump_table+1,X
        STA $11
        JMP ($10)               ; Jump to selected routine
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 3 | 6 | `JMP ($1234)` |

---

## Indexed Indirect: (zp,X)

Also called "Pre-Indexed Indirect". First add X to the Zero Page address,
then use that as a pointer.

```text
(zp,X) Mode:
┌────────────┬────────────┐
│   Opcode   │  ZP Addr   │
│    $A1     │    $10     │     LDA ($10,X)
└────────────┴────────────┘
           ↓
   Calculate: $10 + X = pointer location
           ↓
   Read 16-bit address from that location
           ↓
   Access memory at that address
```

### Pointer Array Access with (zp,X)

```asm
;===============================================================================
; Indexed Indirect (zp,X) - Pointer array access
;===============================================================================
; Setup: Array of pointers at $10-$17
        LDA #<buffer1
        STA $10
        LDA #>buffer1
        STA $11                 ; $10-$11 → buffer1
        
        LDA #<buffer2
        STA $12
        LDA #>buffer2
        STA $13                 ; $12-$13 → buffer2
        
; Access: X selects which pointer
        LDX #$00                ; Select first pointer
        LDA ($10,X)             ; Load from buffer1
        
        LDX #$02                ; Select second pointer
        LDA ($10,X)             ; Load from buffer2
```

### When to Use Indexed Indirect

- Jump tables
- Function pointer arrays
- Multi-buffer access

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 6 | `LDA ($10,X)` |

---

## Indirect Indexed: (zp),Y

Also called "Post-Indexed Indirect". Use Zero Page as a pointer, then add Y
to the result.

```text
(zp),Y Mode:
┌────────────┬────────────┐
│   Opcode   │  ZP Addr   │
│    $B1     │    $10     │     LDA ($10),Y
└────────────┴────────────┘
           ↓
   Read 16-bit address from $10-$11
           ↓
   Add Y to that address
           ↓
   Access memory at final address
```

### Indirect Indexed Examples

This is the **most commonly used** indirect mode:

```asm
;===============================================================================
; Indirect Indexed (zp),Y - Buffer traversal
;===============================================================================
; Setup: Point to buffer
        LDA #<buffer
        STA $10
        LDA #>buffer
        STA $11                 ; $10-$11 → buffer
        
; Access: Y is offset into buffer
        LDY #$00
@loop:
        LDA ($10),Y             ; Load buffer[Y]
        BEQ @done               ; Check for terminator
        JSR process_byte
        INY
        BNE @loop               ; Loop up to 256 bytes
@done:
```

### Practical Example: Memory Copy

```asm
;===============================================================================
; Copy Memory Block Using (zp),Y
;===============================================================================
; Inputs:
;   $10-$11 = Source address
;   $12-$13 = Destination address
;   $14     = Byte count

copy_block:
        LDY #$00
@loop:
        LDA ($10),Y             ; Load from source+Y
        STA ($12),Y             ; Store to dest+Y
        INY
        CPY $14                 ; Reached count?
        BNE @loop
        RTS
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 5+ (load), 6 (store) | `LDA ($10),Y` |

---

## Zero Page Indirect: (zp) — 65C02 Only

Simple indirect through Zero Page without any index. This is a **65C02
enhancement** not available on the original 6502.

```text
(zp) Mode (65C02):
┌────────────┬────────────┐
│   Opcode   │  ZP Addr   │
│    $B2     │    $10     │     LDA ($10)
└────────────┴────────────┘
           ↓
   Read 16-bit address from $10-$11
           ↓
   Access memory at that address
```

### Zero Page Indirect Examples

```asm
;===============================================================================
; Zero Page Indirect (65C02) - Simple pointer dereference
;===============================================================================
; Setup
        LDA #<data
        STA $10
        LDA #>data
        STA $11
        
; Access
        LDA ($10)               ; Load byte from where $10-$11 points
        STA ($12)               ; Store to where $12-$13 points
```

### Comparison with Other Modes

```asm
; All three ways to use a pointer at $10-$11:

        LDA ($10)               ; 65C02: Direct access (5 cycles)
        
        LDY #$00
        LDA ($10),Y             ; All 6502: Same result (5+ cycles)
        
        LDX #$00
        LDA ($10,X)             ; All 6502: Same result (6 cycles)
```

The (zp) mode is cleaner when you don't need an index.

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 5 | `LDA ($10)` |

---

## Relative Mode (Branches Only)

Used by branch instructions. The operand is a signed offset from the current
PC.

```text
Relative Mode:
┌────────────┬────────────┐
│   Opcode   │  Offset    │
│    $D0     │    $F6     │     BNE -10 (backwards)
└────────────┴────────────┘
           ↓
   New PC = Current PC + 2 + Offset
```

### Relative Addressing Examples

The offset is a **signed byte** (-128 to +127):

```asm
;===============================================================================
; Relative Addressing - Branch instructions
;===============================================================================
        LDA $10
        BEQ skip                ; Branch if A = 0
        LDA $20
skip:
        STA $30
        
; Conditional branches:
        BEQ label               ; Branch if Equal (Z=1)
        BNE label               ; Branch if Not Equal (Z=0)
        BCS label               ; Branch if Carry Set
        BCC label               ; Branch if Carry Clear
        BMI label               ; Branch if Minus (N=1)
        BPL label               ; Branch if Plus (N=0)
        BVS label               ; Branch if Overflow Set
        BVC label               ; Branch if Overflow Clear
        
; 65C02 addition:
        BRA label               ; Branch Always (unconditional)
```

### Page Crossing Penalty

If the branch crosses a page boundary, add 1 cycle:

```asm
$10F0:  BNE $1105               ; Crosses from page $10 to $11
                                ; 4 cycles instead of 3
```

| Bytes | Cycles | Example |
|-------|--------|---------|
| 2 | 2 (not taken), 3+ (taken) | `BNE label` |

---

## Addressing Mode Quick Reference

### By Category

| Category | Mode | Syntax | Bytes | Cycles | Example |
|----------|------|--------|-------|--------|---------|
| **No Address** | Implied | — | 1 | 2 | `INX` |
| | Accumulator | A | 1 | 2 | `ASL` |
| **Immediate** | Immediate | #$nn | 2 | 2 | `LDA #$42` |
| **Zero Page** | Zero Page | $nn | 2 | 3-5 | `LDA $10` |
| | Zero Page,X | $nn,X | 2 | 4-6 | `LDA $10,X` |
| | Zero Page,Y | $nn,Y | 2 | 4 | `LDX $10,Y` |
| **Absolute** | Absolute | $nnnn | 3 | 4-6 | `LDA $1234` |
| | Absolute,X | $nnnn,X | 3 | 4-7 | `LDA $1234,X` |
| | Absolute,Y | $nnnn,Y | 3 | 4-7 | `LDA $1234,Y` |
| **Indirect** | Indirect | ($nnnn) | 3 | 6 | `JMP ($1234)` |
| | (Indirect,X) | ($nn,X) | 2 | 6 | `LDA ($10,X)` |
| | (Indirect),Y | ($nn),Y | 2 | 5-6 | `LDA ($10),Y` |
| | (Indirect) | ($nn) | 2 | 5 | `LDA ($10)` ★ |
| **Relative** | Relative | label | 2 | 2-4 | `BNE label` |

★ = 65C02 only

### By Instruction Support

Not all instructions support all addressing modes:

| Instruction | Imm | ZP | ZP,X | ZP,Y | Abs | Abs,X | Abs,Y | (Ind,X) | (Ind),Y | (Ind) |
|-------------|-----|----|----|----|----|----|----|----|----|-----|
| LDA | ✓ | ✓ | ✓ | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓★ |
| STA | - | ✓ | ✓ | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓★ |
| LDX | ✓ | ✓ | - | ✓ | ✓ | - | ✓ | - | - | - |
| LDY | ✓ | ✓ | ✓ | - | ✓ | ✓ | - | - | - | - |
| STX | - | ✓ | - | ✓ | ✓ | - | - | - | - | - |
| STY | - | ✓ | ✓ | - | ✓ | - | - | - | - | - |
| CMP | ✓ | ✓ | ✓ | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓★ |
| INC | - | ✓ | ✓ | - | ✓ | ✓ | - | - | - | - |
| DEC | - | ✓ | ✓ | - | ✓ | ✓ | - | - | - | - |

★ = 65C02 only

---

## Code Examples from Firmware

### Example 1: Mixed Addressing Modes

From [src/main.s](../../src/main.s) - SAVE_CPU_STATE:

```asm
SAVE_CPU_STATE:
        php                             ; Implied
        pha                             ; Implied
        lda     #$01                    ; Immediate
        bra     @continue               ; Relative (65C02)
        
@continue:
        sei                             ; Implied
        cld                             ; Implied
        stz     $7E1A                   ; Absolute (65C02 STZ)
        stx     $7E02                   ; Absolute
        sty     $7E04                   ; Absolute
```

### Example 2: Indexed Access

Initializing a table:

```asm
; From firmware analysis - initializing vector table
        lda     #$10                    ; Immediate
        ldx     #$06                    ; Immediate
@loop_low:
        sta     $7EF8,x                 ; Absolute,X
        dex                             ; Implied
        dex                             ; Implied
        bne     @loop_low               ; Relative
```

### Example 3: Indirect Jump

Interrupt handling:

```asm
IRQ_HANDLER:
        jmp     ($7E70)                 ; Indirect
        ; Jumps to address stored at $7E70-$7E71
```

---

## Common Pitfalls

### Pitfall 1: Forgetting the # for Immediate

```asm
; ❌ WRONG: Loads from address $42
        LDA $42                 ; Zero Page - loads value at $0042

; ✅ CORRECT: Loads the value $42
        LDA #$42                ; Immediate - loads the number $42
```

### Pitfall 2: Zero Page Wrap-Around

```asm
; ❌ UNEXPECTED: Wraps within Zero Page
        LDX #$20
        LDA $F0,X               ; $F0 + $20 = $110 → Wraps to $10!
                                ; Accesses $0010, NOT $0110

; ✅ USE ABSOLUTE for full range
        LDA $00F0,X             ; Forces Absolute,X - accesses $0110
```

### Pitfall 3: Missing Indirect Parentheses

```asm
; These are COMPLETELY different:
        JMP $1234               ; Jump to address $1234
        JMP ($1234)             ; Jump to address STORED at $1234
        
        LDA $10                 ; Load from address $0010
        LDA ($10)               ; Load from address stored at $10-$11
```

### Pitfall 4: Little-Endian Address Order

```asm
; When setting up indirect pointers, low byte comes first!
; To point to $8000:

; ❌ WRONG: Reversed
        LDA #$80
        STA $10                 ; $10 = $80 (high byte in wrong place)
        LDA #$00
        STA $11                 ; $11 = $00
        LDA ($10)               ; Reads from $0080, NOT $8000!

; ✅ CORRECT: Low byte first
        LDA #<$8000             ; = $00
        STA $10
        LDA #>$8000             ; = $80
        STA $11
        LDA ($10)               ; Correctly reads from $8000
```

---

## Summary

| Mode | Syntax | Address Calculation | When to Use |
|------|--------|---------------------|-------------|
| Immediate | `#$nn` | Value in instruction | Constants, masks, initial values |
| Zero Page | `$nn` | $00nn | Fast variable access |
| Zero Page,X | `$nn,X` | $00nn + X (wraps) | Arrays in Zero Page |
| Zero Page,Y | `$nn,Y` | $00nn + Y (wraps) | LDX/STX only |
| Absolute | `$nnnn` | $nnnn | I/O, known addresses |
| Absolute,X | `$nnnn,X` | $nnnn + X | Tables, buffers |
| Absolute,Y | `$nnnn,Y` | $nnnn + Y | Tables, buffers |
| Indirect | `($nnnn)` | Read from $nnnn | JMP through pointer |
| (Indirect,X) | `($nn,X)` | Pointer at $nn+X | Pointer arrays |
| (Indirect),Y | `($nn),Y` | Pointer at $nn + Y | Buffer traversal |
| (Indirect) | `($nn)` | Pointer at $nn | Simple dereference (65C02) |
| Relative | `label` | PC + offset | Branches only |

---

## Hands-On Exercises

### Exercise 1: Identify the Addressing Mode

What addressing mode does each instruction use?

```asm
        LDY #$10
        LDA $20,X
        STA ($30),Y
        JMP ($FFFE)
        INC
        BNE loop
```

**Answer:**

1. `LDY #$10` → **Immediate** (# symbol)
2. `LDA $20,X` → **Zero Page,X** (2-digit address + X)
3. `STA ($30),Y` → **Indirect Indexed** (parentheses, Y outside)
4. `JMP ($FFFE)` → **Indirect** (JMP with parentheses)
5. `INC` → **Accumulator** (65C02, no operand)
6. `BNE loop` → **Relative** (branch instruction)

### Exercise 2: Calculate Effective Addresses

Given: X=$05, Y=$10, $20-$21 contains $00 $40 (pointer to $4000)

What address is accessed?

```asm
        LDA $30,X               ; ?
        LDA $2000,Y             ; ?
        LDA ($20),Y             ; ?
```

**Answer:**

1. `LDA $30,X` → $30 + $05 = **$0035** (Zero Page,X)
2. `LDA $2000,Y` → $2000 + $10 = **$2010** (Absolute,Y)
3. `LDA ($20),Y` → $4000 + $10 = **$4010** (pointer + Y)

### Exercise 3: Fix the Bug

This code should copy 256 bytes from $1000 to $2000. What's wrong?

```asm
        LDX #$00
@loop:
        LDA $1000,X
        STA $2000,X
        INX
        BNE @loop
```

**Answer:**

Nothing is wrong! This is correct. The `BNE` after `INX` will loop until X
wraps from $FF back to $00, copying exactly 256 bytes. This is a common
idiom.

---

## Next Steps

Now that you understand addressing modes, explore:

- [Zero Page](zero-page.md) - Deep dive into the fast memory
- [Registers](registers.md) - The X and Y index registers
- [Memory Map](../architecture/memory-map.md) - Where everything lives
- [USB FIFO](../hardware/usb-fifo.md) - See addressing modes in action

---

*Mastering addressing modes unlocks the full power of 65C02 assembly!*
