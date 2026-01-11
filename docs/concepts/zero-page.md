# Zero Page: The Fast Memory

## Introduction

Imagine you have a desk with many drawers. Most drawers require you to stand up,
walk across the room, and open them. But you have a special top drawer right in
front of you—you can reach it without even standing up. That's **Zero Page** on
the 65C02.

Zero Page is the first 256 bytes of memory ($0000-$00FF). What makes it special
is that the CPU can access these locations using only **one address byte**
instead of two. This saves both space and time.

```text
┌─────────────────────────────────────────────────────────────┐
│                    65C02 Memory Map                          │
├─────────────────────────────────────────────────────────────┤
│  $FFFF ┌──────────────────────┐                              │
│        │                      │                              │
│        │   ROM / RAM / I/O    │  Needs 2 bytes for address   │
│        │    (Full 64KB)       │  (16-bit address: HH LL)     │
│        │                      │                              │
│  $0100 ├──────────────────────┤                              │
│        │       Stack          │  Page 1 ($0100-$01FF)        │
│  $00FF ├──────────────────────┤                              │
│        │    ★ ZERO PAGE ★     │  Only 1 byte for address!    │
│        │   The Fast Memory    │  (8-bit address: LL)         │
│  $0000 └──────────────────────┘                              │
└─────────────────────────────────────────────────────────────┘
```

In this guide, you'll learn:

- Why Zero Page is faster and smaller
- The special addressing modes that use Zero Page
- How to use Zero Page for variables and pointers
- How the W65C02SXB firmware uses Zero Page
- Best practices for allocating Zero Page locations

---

## Prerequisites

Before reading this guide, you should understand:

- [65C02 Registers](registers.md) - A, X, Y registers and their purposes
- Basic assembly concepts (LDA, STA, addressing)
- Hexadecimal notation ($00-$FF)

---

## Why Zero Page is Special

### Size Savings: One Byte Makes a Difference

On the 65C02, every byte counts. ROM space is limited, and smaller code means
more room for features. Zero Page addressing saves one byte per instruction:

```text
Absolute Addressing (3 bytes):     Zero Page Addressing (2 bytes):
┌────────┬────────┬────────┐       ┌────────┬────────┐
│ Opcode │ Low    │ High   │       │ Opcode │ Address│
│  $AD   │  $00   │  $12   │       │  $A5   │  $00   │
└────────┴────────┴────────┘       └────────┴────────┘
   LDA $1200 (3 bytes)                LDA $00 (2 bytes)
```

In a program with hundreds of memory accesses, these savings add up quickly.

### Speed Boost: One Fewer Cycle

The CPU must fetch each byte from memory. With Zero Page, there's one less
byte to fetch, which means one less clock cycle:

| Addressing Mode    | Instruction Size | Clock Cycles | Example        |
|--------------------|------------------|--------------|----------------|
| Zero Page          | 2 bytes          | 3 cycles     | `LDA $10`      |
| Absolute           | 3 bytes          | 4 cycles     | `LDA $1000`    |
| Zero Page,X        | 2 bytes          | 4 cycles     | `LDA $10,X`    |
| Absolute,X         | 3 bytes          | 4+ cycles    | `LDA $1000,X`  |

At 8 MHz (the W65C02SXB oscillator speed), one cycle = 125 nanoseconds.
In tight loops, saving one cycle per iteration makes a noticeable difference.

### The Technical Reason: Address Bus Optimization

The CPU doesn't need to calculate or fetch the high byte of the address—it's
always $00. This is hardwired into the chip:

```text
Zero Page access:
┌─────────────────────────────────────────────────┐
│ Cycle 1: Fetch opcode                           │
│ Cycle 2: Fetch ZP address (low byte only)       │
│ Cycle 3: Read/write data at $00LL               │
└─────────────────────────────────────────────────┘
          ↑
          High byte is automatically $00

Absolute access:
┌─────────────────────────────────────────────────┐
│ Cycle 1: Fetch opcode                           │
│ Cycle 2: Fetch address low byte                 │
│ Cycle 3: Fetch address high byte                │
│ Cycle 4: Read/write data at $HHLL               │
└─────────────────────────────────────────────────┘
```

---

## Zero Page Addressing Modes

The 65C02 has several addressing modes that specifically use Zero Page.
Each serves a different purpose.

### Zero Page Direct

The simplest form—access a location in Zero Page directly:

```asm
;-----------------------------------------------------------------------
; Zero Page Direct: LDA zp / STA zp
;-----------------------------------------------------------------------
        LDA $10                 ; Load byte from $0010 into A
        STA $20                 ; Store A into $0020

; Compare with Absolute:
        LDA $0010               ; Same result, but takes more space/time
        STA $0020               ; Same result, but takes more space/time
```

**When to use:** Simple variables that fit in one byte.

### Zero Page Indexed (,X and ,Y)

Add an index register to the Zero Page address:

```asm
;-----------------------------------------------------------------------
; Zero Page,X: Access arrays in Zero Page
;-----------------------------------------------------------------------
        LDX #$03                ; Index = 3
        LDA $10,X               ; Load from $0010 + 3 = $0013

; Zero Page,Y (only works with LDX/STX):
        LDY #$05                ; Index = 5
        LDX $10,Y               ; Load X from $0010 + 5 = $0015
```

**Important:** The address wraps within Zero Page. `$FE,X` with X=$05
becomes $03, NOT $103:

```text
Zero Page Wrap-around:
   $FE + $05 = $103  →  Wraps to $03 (stays in Zero Page!)

   ┌────────────────────────────────────────────┐
   │ $00  $01  $02  $03 ←─┐  ...  $FE  $FF      │
   │              (result) │       ↑             │
   │                       └───────┘             │
   │                       Wrap around!          │
   └────────────────────────────────────────────┘
```

### Zero Page Indirect: The Pointer Modes

These are the most powerful Zero Page modes—they use Zero Page locations as
**pointers** to anywhere in the 64KB address space.

#### Indexed Indirect: (zp,X)

First add X to the Zero Page address, then use that as a pointer:

```asm
;-----------------------------------------------------------------------
; Indexed Indirect: (zp,X) - "Pre-indexed Indirect"
;-----------------------------------------------------------------------
; Setup: Store pointer at $10-$11
        LDA #<$1234             ; Low byte of target address
        STA $10
        LDA #>$1234             ; High byte of target address
        STA $11

; Access: X selects which pointer to use
        LDX #$00                ; Use pointer at $10-$11
        LDA ($10,X)             ; Load from address stored at ($10+X)
                                ; Reads pointer from $10-$11 = $1234
                                ; Then loads byte from $1234
```

**Use case:** Jump tables, function pointer arrays.

#### Indirect Indexed: (zp),Y

Use the Zero Page location as a pointer, then add Y:

```asm
;-----------------------------------------------------------------------
; Indirect Indexed: (zp),Y - "Post-indexed Indirect"
;-----------------------------------------------------------------------
; Setup: Store base pointer at $10-$11
        LDA #<$1200             ; Point to buffer at $1200
        STA $10
        LDA #>$1200
        STA $11

; Access: Y is the offset into the buffer
        LDY #$00                ; Start of buffer
@loop:
        LDA ($10),Y             ; Load from ($1200 + Y)
        BEQ @done               ; Check for end
        JSR PROCESS_BYTE
        INY                     ; Next byte
        BNE @loop               ; Continue (up to 256 bytes)
@done:
```

**Use case:** Most common indirect mode—walking through buffers, strings,
and data structures.

#### Indirect (65C02 only): (zp)

The 65C02 added a simpler indirect mode without any index:

```asm
;-----------------------------------------------------------------------
; Zero Page Indirect: (zp) - 65C02 only!
;-----------------------------------------------------------------------
; Setup: Store pointer at $10-$11
        LDA #<$4000
        STA $10
        LDA #>$4000
        STA $11

; Access: Simple indirect
        LDA ($10)               ; Load from address at $10-$11
        STA ($12)               ; Store to address at $12-$13
```

**Note:** This mode doesn't exist on the original NMOS 6502—it's a 65C02
enhancement. The W65C02SXB uses the W65C02S, so this mode is available.

### Addressing Mode Summary Table

| Mode              | Syntax       | Bytes | Cycles | Effective Address        |
|-------------------|--------------|-------|--------|--------------------------|
| Zero Page         | `LDA $10`    | 2     | 3      | $0010                    |
| Zero Page,X       | `LDA $10,X`  | 2     | 4      | $0010 + X (wraps in ZP)  |
| Zero Page,Y       | `LDX $10,Y`  | 2     | 4      | $0010 + Y (wraps in ZP)  |
| (Indirect,X)      | `LDA ($10,X)` | 2     | 6      | Pointer at ($10+X)       |
| (Indirect),Y      | `LDA ($10),Y` | 2     | 5+     | Pointer at $10, plus Y   |
| (Indirect)        | `LDA ($10)`  | 2     | 5      | Pointer at $10 (65C02)   |

---

## Using Zero Page Effectively

### Zero Page for Variables

Use Zero Page for frequently-accessed variables:

```asm
;===============================================================================
; Zero Page Variable Allocation
;===============================================================================
; Define your Zero Page variables at the start of your program

.segment "ZEROPAGE"

counter:        .res 1          ; Loop counter (1 byte)
temp:           .res 1          ; Temporary storage (1 byte)
ptr_lo:         .res 1          ; Pointer low byte
ptr_hi:         .res 1          ; Pointer high byte
buffer_idx:     .res 1          ; Index into buffer

;===============================================================================
; Usage in Code
;===============================================================================
.segment "CODE"

increment_counter:
        INC counter             ; Zero Page access - fast!
        LDA counter
        CMP #$10
        BNE @not_done
        STZ counter             ; 65C02: Store Zero directly
@not_done:
        RTS
```

### Zero Page for 16-bit Pointers

Since the 65C02 is an 8-bit CPU, 16-bit addresses need two bytes.
Zero Page is perfect for storing pointers:

```asm
;===============================================================================
; 16-bit Pointer Operations
;===============================================================================

; Zero Page pointer locations
PTR     = $10                   ; $10 = low byte, $11 = high byte

;-------------------------------------------------------------------------------
; Load a 16-bit address into the pointer
;-------------------------------------------------------------------------------
set_pointer:
        ; Point to $1234
        LDA #<$1234             ; #$34 (low byte)
        STA PTR
        LDA #>$1234             ; #$12 (high byte)
        STA PTR+1
        RTS

;-------------------------------------------------------------------------------
; Increment a 16-bit pointer
;-------------------------------------------------------------------------------
inc_pointer:
        INC PTR                 ; Increment low byte
        BNE @done               ; If no wrap, done
        INC PTR+1               ; Increment high byte if low wrapped
@done:
        RTS

;-------------------------------------------------------------------------------
; Add A to pointer (16-bit addition)
;-------------------------------------------------------------------------------
add_to_pointer:
        CLC                     ; Clear carry for addition
        ADC PTR                 ; Add A to low byte
        STA PTR
        BCC @done               ; If no carry, done
        INC PTR+1               ; Add carry to high byte
@done:
        RTS
```

### Zero Page for Fast Temporary Storage

When you need to preserve registers temporarily:

```asm
;===============================================================================
; Register Preservation Pattern
;===============================================================================

SAVE_A  = $00                   ; Temporary for A
SAVE_X  = $01                   ; Temporary for X
SAVE_Y  = $02                   ; Temporary for Y

some_routine:
        ; Save all registers
        STA SAVE_A              ; Quick Zero Page stores
        STX SAVE_X
        STY SAVE_Y

        ; ... do work that modifies A, X, Y ...

        ; Restore all registers
        LDA SAVE_A
        LDX SAVE_X
        LDY SAVE_Y
        RTS
```

**Alternative:** Use the stack with PHA/PHX/PHY. The choice depends on
whether you need the values in a specific order and how deep your stack is.

---

## Zero Page in the W65C02SXB Firmware

The W65C02SXB firmware uses Zero Page sparingly but effectively. Let's examine
how it uses indirect addressing for pointer operations.

### Firmware Zero Page Usage

From analysis of the firmware, several Zero Page locations are used:

```text
Zero Page Locations in Firmware:
┌──────────┬───────────────────────────────────────┐
│ Address  │ Usage                                 │
├──────────┼───────────────────────────────────────┤
│ $00-$01  │ General purpose pointer               │
│ $02      │ Temporary byte                        │
│ $03-$04  │ Additional pointer                    │
│ $05-$06  │ Saved during operations               │
└──────────┴───────────────────────────────────────┘

Saved Zero Page (in $7E14-$7E18):
  The firmware saves ZP locations $00-$04 to RAM
  at $7E14-$7E18 during initialization, allowing
  restoration after monitor commands.
```

From [HARDWARE.md](../HARDWARE.md):

```markdown
| Address | Size | Usage |
|---------|------|-------|
| $7E14-$7E18 | 5 | Saved zero page |
```

### Monitor Command Example: Pointer Usage

The firmware's monitor commands use Zero Page pointers to access arbitrary
memory locations. Here's the pattern:

```asm
;===============================================================================
; Example: Reading user-specified memory address
;===============================================================================
; The monitor receives a 16-bit address from USB and stores it in Zero Page,
; then uses indirect addressing to access that memory.

ZP_PTR  = $00                   ; Pointer in Zero Page

read_memory_command:
        ; Receive address low byte via USB
        JSR USB_RECEIVE_BYTE    ; Returns byte in A
        STA ZP_PTR              ; Store low byte

        ; Receive address high byte
        JSR USB_RECEIVE_BYTE    ; Returns byte in A
        STA ZP_PTR+1            ; Store high byte

        ; Now read the byte at that address
        LDA (ZP_PTR)            ; Indirect access! (65C02 mode)
                                ; Could also use: LDY #$00 / LDA (ZP_PTR),Y

        ; Send the byte back via USB
        JSR USB_SEND_BYTE
        RTS
```

### Save and Restore Pattern

The firmware saves Zero Page locations before operations that might corrupt them:

```asm
;===============================================================================
; From HARDWARE.md: Zero Page Save/Restore
;===============================================================================
; The firmware saves ZP $00-$04 to RAM at $7E14-$7E18

SAVE_ZERO_PAGE:
        LDX #$04                ; 5 bytes ($00-$04)
@loop:
        LDA $00,X               ; Load from Zero Page
        STA $7E14,X             ; Save to firmware RAM area
        DEX
        BPL @loop               ; Continue for all 5 bytes
        RTS

RESTORE_ZERO_PAGE:
        LDX #$04
@loop:
        LDA $7E14,X             ; Load from save area
        STA $00,X               ; Restore to Zero Page
        DEX
        BPL @loop
        RTS
```

This pattern is important when your code might be interrupted or when calling
routines that use the same Zero Page locations.

---

## Best Practices for Zero Page Allocation

### Plan Your Zero Page Layout

Zero Page is precious—only 256 bytes! Plan carefully:

```asm
;===============================================================================
; Zero Page Allocation Strategy
;===============================================================================

; Group 1: Essential pointers ($00-$0F)
PTR1            = $00           ; General purpose pointer (2 bytes)
PTR2            = $02           ; Secondary pointer (2 bytes)
PTR3            = $04           ; Third pointer (2 bytes)
; $06-$0F reserved for additional pointers

; Group 2: Counters and indices ($10-$1F)
LOOP_COUNT      = $10           ; Loop counter
BYTE_COUNT      = $11           ; Byte counter
BUFFER_IDX      = $12           ; Buffer index
; $13-$1F reserved for counters

; Group 3: Temporary storage ($20-$2F)
TEMP1           = $20           ; Temporary byte 1
TEMP2           = $21           ; Temporary byte 2
TEMP3           = $22           ; Temporary byte 3
; $23-$2F reserved for temporaries

; Group 4: Application-specific ($30-$7F)
; ... your application variables ...

; Group 5: System/Library use ($80-$FF)
; Reserve for libraries, interrupt handlers, etc.
```

### Avoid Hardcoded Numbers

Use symbolic constants instead of magic numbers:

```asm
; ❌ BAD: Hardcoded Zero Page addresses
        LDA $12
        STA $13
        LDA ($14),Y

; ✅ GOOD: Symbolic names
SOURCE_PTR      = $14
DEST_PTR        = $16
TEMP            = $18

        LDA (SOURCE_PTR),Y
        STA (DEST_PTR),Y
```

### Document Your Zero Page Map

Include a map at the top of your main source file:

```asm
;===============================================================================
; Zero Page Memory Map
;===============================================================================
;
; $00-$01: String pointer (used by print routines)
; $02-$03: Destination pointer (used by copy routines)
; $04-$05: Source pointer (used by copy routines)
; $06:     Temporary byte (general use)
; $07:     Loop counter (used by delay routines)
; $08-$0F: Reserved for interrupt handler
; $10-$1F: Monitor command variables
; $20-$7F: User program variables
; $80-$FF: Reserved for future expansion
;
;===============================================================================
```

### Avoid Conflicts

If using libraries or calling ROM routines, check which Zero Page locations
they use:

```asm
;===============================================================================
; Checking for Zero Page Conflicts
;===============================================================================
; Before using a Zero Page location, verify:
;
; 1. The firmware doesn't use it ($00-$04 used by firmware)
; 2. Your libraries don't use it
; 3. Interrupt handlers don't corrupt it
;
; Safe for user programs on W65C02SXB:
;   $05-$6F: Generally safe
;   $70-$7F: May be used during USB operations
;   $80-$FF: Safe if no libraries need them
;===============================================================================
```

---

## Code Examples

### Example 1: String Copy Using Zero Page Pointers

```asm
;===============================================================================
; String Copy Routine
;===============================================================================
; Copies a null-terminated string from source to destination.
;
; Inputs:
;   SOURCE_PTR ($10-$11): Points to source string
;   DEST_PTR   ($12-$13): Points to destination
;
; Outputs:
;   String copied, pointers unchanged
;
; Uses: A, Y
;===============================================================================

SOURCE_PTR      = $10
DEST_PTR        = $12

STRING_COPY:
        LDY #$00                ; Start at offset 0
@loop:
        LDA (SOURCE_PTR),Y      ; Load character from source
        STA (DEST_PTR),Y        ; Store to destination
        BEQ @done               ; If null terminator, done
        INY                     ; Next character
        BNE @loop               ; Continue (max 256 chars)
@done:
        RTS

;-------------------------------------------------------------------------------
; Usage Example
;-------------------------------------------------------------------------------
copy_hello:
        ; Set source pointer
        LDA #<hello_msg
        STA SOURCE_PTR
        LDA #>hello_msg
        STA SOURCE_PTR+1

        ; Set destination pointer
        LDA #<buffer
        STA DEST_PTR
        LDA #>buffer
        STA DEST_PTR+1

        ; Perform the copy
        JSR STRING_COPY
        RTS

hello_msg:
        .asciiz "Hello, World!"

buffer:
        .res 64                 ; 64-byte buffer
```

### Example 2: 16-bit Counter Using Zero Page

```asm
;===============================================================================
; 16-bit Counter in Zero Page
;===============================================================================

COUNTER_LO      = $20
COUNTER_HI      = $21

;-------------------------------------------------------------------------------
; Initialize counter to zero
;-------------------------------------------------------------------------------
COUNTER_INIT:
        STZ COUNTER_LO          ; 65C02: Store Zero
        STZ COUNTER_HI
        RTS

;-------------------------------------------------------------------------------
; Increment 16-bit counter
;-------------------------------------------------------------------------------
COUNTER_INC:
        INC COUNTER_LO          ; Increment low byte
        BNE @done               ; If no wrap to zero, done
        INC COUNTER_HI          ; Else increment high byte
@done:
        RTS

;-------------------------------------------------------------------------------
; Decrement 16-bit counter
;-------------------------------------------------------------------------------
COUNTER_DEC:
        LDA COUNTER_LO          ; Check if low byte is zero
        BNE @dec_lo             ; If not, just decrement low
        DEC COUNTER_HI          ; Else decrement high first
@dec_lo:
        DEC COUNTER_LO          ; Decrement low byte
        RTS

;-------------------------------------------------------------------------------
; Check if counter is zero
;-------------------------------------------------------------------------------
COUNTER_IS_ZERO:
        LDA COUNTER_LO          ; Load low byte
        ORA COUNTER_HI          ; OR with high byte
        RTS                     ; Z flag set if counter = 0
```

### Example 3: Array Access Using Zero Page Index

```asm
;===============================================================================
; Lookup Table Access
;===============================================================================
; Uses Zero Page for the table and indexed addressing for access

.segment "ZEROPAGE"
table_index:    .res 1          ; Current index (0-15)

.segment "CODE"

; Lookup table (could be in ROM or RAM)
command_table:
        .byte   $00, $01, $02, $03      ; Command codes
        .byte   $10, $11, $12, $13
        .byte   $20, $21, $22, $23
        .byte   $30, $31, $32, $33

;-------------------------------------------------------------------------------
; Get command from table
;-------------------------------------------------------------------------------
get_command:
        LDX table_index         ; Load index into X
        LDA command_table,X     ; Get command from table
        RTS                     ; Return with command in A

;-------------------------------------------------------------------------------
; Process commands 0-15
;-------------------------------------------------------------------------------
process_all_commands:
        STZ table_index         ; Start at index 0
@loop:
        JSR get_command         ; Get next command
        JSR execute_command     ; Execute it
        INC table_index         ; Next index
        LDA table_index
        CMP #$10                ; Done all 16?
        BNE @loop               ; No, continue
        RTS
```

---

## Common Pitfalls

### Pitfall 1: Forgetting Zero Page Wrap-Around

Indexed Zero Page addressing wraps within Zero Page, not into Page 1:

```asm
; ❌ PROBLEM: Address wraps unexpectedly
        LDA #$FF
        STA $FF                 ; Store $FF at $00FF

        LDX #$02
        LDA $FF,X               ; Expects $0101? NO! Gets $0001!
                                ; Zero Page wraps: $FF + $02 = $01

; ✅ SOLUTION: Use absolute addressing for Page 1 access
        LDA $00FF,X             ; Force absolute: accesses $0101
```

### Pitfall 2: Pointer Byte Order (Little-Endian)

The 65C02 uses little-endian byte order—low byte first:

```asm
; ❌ WRONG: Bytes in wrong order
PTR     = $10
        LDA #$80                ; Want to point to $8000
        STA PTR                 ; $10 = $80
        LDA #$00
        STA PTR+1               ; $11 = $00
        LDA (PTR)               ; Reads from $0080, NOT $8000!

; ✅ CORRECT: Low byte at lower address
        LDA #<$8000             ; = $00 (low byte)
        STA PTR                 ; $10 = $00
        LDA #>$8000             ; = $80 (high byte)
        STA PTR+1               ; $11 = $80
        LDA (PTR)               ; Correctly reads from $8000
```

### Pitfall 3: Corrupting Pointers Mid-Operation

Don't modify pointer bytes between setting them and using them:

```asm
; ❌ DANGEROUS: Pointer corrupted
PTR     = $10
        LDA #<buffer
        STA PTR
        JSR some_routine        ; This routine uses $10-$11 too!
        LDA #>buffer            ; PTR might be corrupted now!
        STA PTR+1
        LDA (PTR)               ; Wrong address!

; ✅ SAFE: Complete pointer before calling subroutines
        LDA #<buffer
        STA PTR
        LDA #>buffer
        STA PTR+1               ; Pointer is complete
        JSR some_routine        ; Even if this uses $10-$11...
        ; ...you need to reload the pointer after the call
        LDA #<buffer
        STA PTR
        LDA #>buffer
        STA PTR+1
        LDA (PTR)               ; Now it's correct
```

### Pitfall 4: Not Reserving Zero Page for Interrupts

If interrupts use Zero Page, they can corrupt your variables:

```asm
; ❌ PROBLEM: Interrupt corrupts Zero Page variable
main_code:
        LDA #<$1234
        STA $10
        ; <<< INTERRUPT OCCURS HERE >>>
        ; IRQ handler uses $10-$11 for its own pointer!
        LDA #>$1234
        STA $11                 ; $10 is already corrupted!
        LDA ($10)               ; Wrong address!

; ✅ SOLUTION: Reserve separate ZP ranges
; Main program: $00-$1F
; Interrupt handlers: $20-$3F (never overlap!)

IRQ_PTR = $20                   ; Interrupt handler uses $20-$21
```

---

## Summary

Zero Page is one of the 65C02's most important features for writing efficient code:

| Concept              | Key Point                                          |
|----------------------|----------------------------------------------------|
| **Location**         | First 256 bytes: $0000-$00FF                       |
| **Speed advantage**  | 1 fewer cycle per access                           |
| **Size advantage**   | 1 fewer byte per instruction                       |
| **Special modes**    | Indirect addressing only works with Zero Page      |
| **Pointers**         | Store 16-bit addresses in consecutive ZP bytes     |
| **Wrap-around**      | Indexed ZP wraps within $00-$FF                    |
| **Byte order**       | Little-endian: low byte first                      |
| **Planning**         | Document your ZP allocation to avoid conflicts     |

**Golden Rules:**

1. Use Zero Page for frequently-accessed variables
2. Store pointers in Zero Page for indirect addressing
3. Document which Zero Page locations you use
4. Reserve separate ranges for interrupts
5. Remember: indexed Zero Page wraps within $00-$FF

---

## Hands-On Exercises

### Exercise 1: Memory Fill Using Indirect Addressing

Write a routine that fills a memory block with a specific byte value.

**Requirements:**

- Zero Page pointer at $10-$11 for destination
- Fill byte passed in A register
- Count passed in X register (1-256 bytes, 0 = 256)

**Skeleton:**

```asm
DEST_PTR = $10

; A = fill byte, X = count (1-256)
MEMORY_FILL:
        ; Your code here
        RTS
```

**Answer:**

```asm
DEST_PTR = $10

MEMORY_FILL:
        LDY #$00                ; Start at offset 0
@loop:
        STA (DEST_PTR),Y        ; Store fill byte
        INY                     ; Next offset
        DEX                     ; Decrement count
        BNE @loop               ; Continue until X = 0
        RTS

; Usage example: Fill $1000-$10FF with $AA
        LDA #<$1000
        STA DEST_PTR
        LDA #>$1000
        STA DEST_PTR+1
        LDA #$AA                ; Fill byte
        LDX #$00                ; Count = 256 (0 means 256)
        JSR MEMORY_FILL
```

### Exercise 2: String Length Counter

Write a routine that counts the length of a null-terminated string.

**Requirements:**

- Zero Page pointer at $10-$11 points to the string
- Return length in A (0-255)

**Skeleton:**

```asm
STRING_PTR = $10

STRING_LENGTH:
        ; Your code here
        RTS
```

**Answer:**

```asm
STRING_PTR = $10

STRING_LENGTH:
        LDY #$00                ; Length counter / offset
@loop:
        LDA (STRING_PTR),Y      ; Load character
        BEQ @done               ; If null, we're done
        INY                     ; Increment length
        BNE @loop               ; Continue (max 255)
@done:
        TYA                     ; Transfer length to A
        RTS

; Usage:
        LDA #<my_string
        STA STRING_PTR
        LDA #>my_string
        STA STRING_PTR+1
        JSR STRING_LENGTH       ; Returns length in A
```

### Exercise 3: 16-bit Compare Using Zero Page

Write a routine that compares two 16-bit values stored in Zero Page.

**Requirements:**

- First value at $10-$11 (VALUE1)
- Second value at $12-$13 (VALUE2)
- Set carry flag: C=1 if VALUE1 >= VALUE2, C=0 if VALUE1 < VALUE2

**Skeleton:**

```asm
VALUE1 = $10    ; Low byte at $10, high byte at $11
VALUE2 = $12    ; Low byte at $12, high byte at $13

COMPARE_16BIT:
        ; Your code here
        RTS
```

**Answer:**

```asm
VALUE1 = $10
VALUE2 = $12

COMPARE_16BIT:
        ; Compare high bytes first
        LDA VALUE1+1
        CMP VALUE2+1
        BNE @done               ; If not equal, we have our answer
        ; High bytes equal, compare low bytes
        LDA VALUE1
        CMP VALUE2
@done:
        RTS                     ; Carry set if VALUE1 >= VALUE2

; Usage: Compare $1234 with $5678
        ; Load VALUE1 = $1234
        LDA #$34
        STA VALUE1
        LDA #$12
        STA VALUE1+1

        ; Load VALUE2 = $5678
        LDA #$78
        STA VALUE2
        LDA #$56
        STA VALUE2+1

        JSR COMPARE_16BIT
        BCS value1_greater_or_equal
        ; VALUE1 < VALUE2
        BCC value1_less
```

---

## Next Steps

Now that you understand Zero Page, continue your learning:

- [Addressing Modes](addressing-modes.md) - Dive deeper into all 65C02 addressing modes
- [Memory-Mapped I/O](memory-mapped-io.md) - Learn how I/O chips appear in the memory map
- [Memory Map](../architecture/memory-map.md) - Complete W65C02SXB memory layout
- [Stack Operations](stack.md) - The other special memory page ($0100-$01FF)

---

*Zero Page mastery is a hallmark of efficient 6502 programming. Use it wisely!*
