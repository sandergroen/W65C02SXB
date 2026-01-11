# ROM Banking

## Introduction

The W65C02SXB has a problem: it has **128KB of Flash ROM**, but the 65C02 CPU can only address **64KB total**! And after subtracting RAM and I/O space, only **32KB** is available for ROM ($8000-$FFFF).

The solution? **ROM banking** - a technique that lets you switch which 32KB "chunk" of Flash is visible to the CPU.

Think of it like a bookshelf with 4 large books, but you can only have one book open on your desk at a time. You need to close one book and open another to read different content.

```text
128KB Flash ROM                    CPU Address Space
┌─────────────────┐               ┌─────────────────┐
│                 │               │                 │
│  Bank 3 (32KB)  │◄──┐           │  $8000-$FFFF    │
│  WDC Firmware   │   │           │                 │
├─────────────────┤   │  Select   │    Only ONE     │
│                 │   │  One Bank │    32KB bank    │
│  Bank 2 (32KB)  │◄──┤  ══════►  │    visible      │
│  User Code      │   │           │    at a time!   │
├─────────────────┤   │           │                 │
│                 │   │           │                 │
│  Bank 1 (32KB)  │◄──┤           ├─────────────────┤
│  User Code      │   │           │  $0000-$7FFF    │
├─────────────────┤   │           │  RAM + I/O      │
│                 │   │           │  (always here)  │
│  Bank 0 (32KB)  │◄──┘           │                 │
│  User Code      │               │                 │
└─────────────────┘               └─────────────────┘
```

In this document, we'll explore how ROM banking works on the W65C02SXB and how to safely switch between banks.

## Prerequisites

Before diving in, you should understand:

- [VIA Overview](via-overview.md) - Basic VIA register concepts
- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as memory

---

## Why Banking is Necessary

### The 65C02 Address Space Limitation

The 65C02 has a **16-bit address bus**, which means:

- 16 bits = 2^16 = 65,536 possible addresses
- That's exactly **64KB** of addressable memory
- No more, no less!

### How the 64KB is Divided

On the W65C02SXB:

| Address Range | Size | Content |
| --------------- | ------ | --------- |
| $0000-$7EFF | ~32KB | RAM |
| $7F00-$7FFF | 256 bytes | I/O Chips (VIA, PIA, ACIA) |
| $8000-$FFFF | 32KB | ROM (banked!) |

So only the upper 32KB is available for ROM code.

### The Banking Solution

ROM banking adds **extra address lines** (A15, A16) outside the CPU:

```text
                   ┌─────────────────────────────────────┐
                   │         128KB Flash ROM             │
                   │                                     │
  CPU A0-A14 ─────►│  A0-A14 (selects byte within bank) │
  (15 lines)       │                                     │
                   │  A15-A16 (selects which bank)      │◄──── From VIA2
                   │                                     │      (2 lines)
                   └─────────────────────────────────────┘

  CPU provides:    A0-A14 = 32KB addressing within a bank
  VIA2 provides:   A15-A16 = 4 bank selection (2 bits = 4 combinations)
  
  Total:           17 bits = 128KB addressable!
```

---

## The Four ROM Banks

### Bank Layout

| Bank | VIA2 Pins | Flash Address | CPU Address | Purpose |
| ------ | ----------- | --------------- | ------------- | --------- |
| 0 | CA1=0, CB1=0 | $00000-$07FFF | $8000-$FFFF | User code |
| 1 | CA1=0, CB1=1 | $08000-$0FFFF | $8000-$FFFF | User code |
| 2 | CA1=1, CB1=0 | $10000-$17FFF | $8000-$FFFF | User code |
| 3 | CA1=1, CB1=1 | $18000-$1FFFF | $8000-$FFFF | **WDC Firmware** |

### Visual Representation

```text
Flash ROM Physical Layout:
        ┌─────────────────────────────────────────────────────────┐
$1FFFF  │                                                         │
        │            BANK 3 - WDC Factory Firmware                │
        │                                                         │
        │   Contains: Monitor, USB routines, Flash programming    │
        │   WARNING: Do not erase! Board won't boot without it!   │
        │                                                         │
$18000  ├─────────────────────────────────────────────────────────┤
$17FFF  │                                                         │
        │            BANK 2 - User Bank                           │
        │                                                         │
        │   Available for your programs                           │
        │                                                         │
$10000  ├─────────────────────────────────────────────────────────┤
$0FFFF  │                                                         │
        │            BANK 1 - User Bank                           │
        │                                                         │
        │   Available for your programs                           │
        │                                                         │
$08000  ├─────────────────────────────────────────────────────────┤
$07FFF  │                                                         │
        │            BANK 0 - User Bank                           │
        │                                                         │
        │   Available for your programs                           │
        │                                                         │
$00000  └─────────────────────────────────────────────────────────┘
```

### Default Bank on Reset

When you power on or reset the W65C02SXB:

- **Bank 3** is automatically selected
- This happens because of **pull-up resistors** on CA1 and CB1
- The CPU starts executing from the WDC firmware
- This is why the monitor always starts!

---

## The PCR Register

### What is PCR?

The **Peripheral Control Register** (PCR) at address **$7FEC** controls several VIA2 features, including the CA1 and CB1 pin behaviors that select the ROM bank.

### PCR Bit Layout

```text
PCR Register ($7FEC):
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ Bit7│ Bit6│ Bit5│ Bit4│ Bit3│ Bit2│ Bit1│ Bit0│
├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
│CB2.2│CB2.1│CB2.0│CB1  │CA2.2│CA2.1│CA2.0│CA1  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘
  │     │     │     │     │     │     │     │
  │     │     │     │     │     │     │     └── CA1 Control (Bank bit 0)
  │     │     │     │     └─────┴─────┴──────── CA2 Control (3 bits)
  │     │     │     └───────────────────────── CB1 Control (Bank bit 1)
  └─────┴─────┴─────────────────────────────── CB2 Control (3 bits)
```

### Bank Selection Bits

Only **two bits** control ROM banking:

| Bit | Name | Effect |
| ----- | ------ | -------- |
| Bit 0 | CA1C | Controls CA1 edge/bank A15 |
| Bit 4 | CB1C | Controls CB1 edge/bank A16 |

### Bank Selection Truth Table

| CB1C (Bit 4) | CA1C (Bit 0) | Bank | PCR Value (others = 0) |
| -------------- | -------------- | ------ | ------------------------ |
| 0 | 0 | 0 | $00 |
| 0 | 1 | 1 | $01 |
| 1 | 0 | 2 | $10 |
| 1 | 1 | 3 | $11 |

**Important:** The other PCR bits control CB2 and CA2 functions. When switching banks, you must preserve these bits if they're being used for other purposes!

---

## Bank Indicator LEDs

The W65C02SXB has two LEDs that show the current ROM bank:

| LED | Signal | Bank 0 | Bank 1 | Bank 2 | Bank 3 |
| ----- | -------- | -------- | -------- | -------- | -------- |
| FA15 | Flash A15 | ON | OFF | ON | OFF |
| FAMS | Flash AMS | ON | ON | OFF | OFF |

```text
LED Pattern:

  Bank 0:  ●  ●    (Both ON)
  Bank 1:  ○  ●    (FAMS ON only)
  Bank 2:  ●  ○    (FA15 ON only)  
  Bank 3:  ○  ○    (Both OFF - default!)
           │  │
         FA15 FAMS
```

This gives you instant visual feedback about which bank is selected!

---

## Switching Banks in Code

### Basic Bank Switch

Here's the simplest way to switch banks:

```asm
;===============================================================================
; Switch to Bank 0
;===============================================================================
SELECT_BANK_0:
        lda     VIA2_PCR        ; Read current PCR value
        and     #$EE            ; Clear bits 0 and 4 (CA1C and CB1C)
        sta     VIA2_PCR        ; Write back
        rts
```

```asm
;===============================================================================
; Switch to Bank 1
;===============================================================================
SELECT_BANK_1:
        lda     VIA2_PCR        ; Read current PCR
        and     #$EE            ; Clear bank bits
        ora     #$01            ; Set CA1C (bit 0)
        sta     VIA2_PCR        ; Write back
        rts
```

```asm
;===============================================================================
; Switch to Bank 2
;===============================================================================
SELECT_BANK_2:
        lda     VIA2_PCR        ; Read current PCR
        and     #$EE            ; Clear bank bits
        ora     #$10            ; Set CB1C (bit 4)
        sta     VIA2_PCR        ; Write back
        rts
```

```asm
;===============================================================================
; Switch to Bank 3 (WDC Firmware)
;===============================================================================
SELECT_BANK_3:
        lda     VIA2_PCR        ; Read current PCR
        ora     #$11            ; Set both CA1C and CB1C
        sta     VIA2_PCR        ; Write back
        rts
```

### Generic Bank Switch Routine

Here's a more flexible approach:

```asm
;===============================================================================
; SELECT_BANK - Switch to specified ROM bank
;-------------------------------------------------------------------------------
; Input:
;   A = Bank number (0-3)
; Output:
;   None
; Preserves:
;   X, Y
; Note:
;   DANGER! Code must be in RAM or calling bank before switching!
;===============================================================================
SELECT_BANK:
        pha                     ; Save bank number
        
        ; Prepare the bank bits
        ; Bank 0 = %00000000, Bank 1 = %00000001
        ; Bank 2 = %00010000, Bank 3 = %00010001
        
        and     #$02            ; Isolate bit 1 (will become bit 4)
        asl                     ; Shift left
        asl                     ; Now in bit 3
        asl                     ; Now in bit 4
        sta     TEMP            ; Save CB1C bit
        
        pla                     ; Restore original bank
        and     #$01            ; Isolate bit 0 (CA1C)
        ora     TEMP            ; Combine with CB1C
        sta     TEMP            ; Save bank bits
        
        lda     VIA2_PCR        ; Read current PCR
        and     #$EE            ; Clear bank bits (preserve other functions)
        ora     TEMP            ; Insert new bank bits
        sta     VIA2_PCR        ; Switch bank!
        
        rts
```

---

## The Danger of Bank Switching

### The Code Disappearance Problem

Here's the critical issue: **when you switch banks, the code you're running might disappear!**

```text
Scenario: Running code in Bank 0, switching to Bank 1

BEFORE:                          AFTER:
┌─────────────────┐              ┌─────────────────┐
│ Bank 0 Code     │              │ Bank 1 Code     │
│                 │              │                 │
│ $9000: LDA #$01 │              │ $9000: ???      │ ← Different code!
│ $9002: STA $7FEC│ ← Switch!    │ $9002: ???      │
│ $9005: RTS      │              │ $9005: ???      │ ← RTS goes WHERE?
│                 │              │                 │
└─────────────────┘              └─────────────────┘
     Running here ──────────────────► Chaos!
```

**After** the `STA $7FEC` instruction executes:

1. Bank 1 is now visible
2. The CPU fetches the next instruction from $9005
3. But $9005 in Bank 1 contains *completely different code*!
4. The CPU runs whatever garbage is there

### Safe Bank Switching Strategies

There are three safe approaches:

#### Strategy 1: Switch from RAM

Copy the bank-switching code to RAM and execute it there:

```asm
; Copy switch routine to RAM ($0200-$020F)
SETUP_BANK_SWITCH:
        ldx     #$0F
@copy:  lda     SWITCH_ROUTINE,x
        sta     $0200,x
        dex
        bpl     @copy
        rts

; The actual switch routine (will be copied to RAM)
SWITCH_ROUTINE:
        lda     VIA2_PCR        ; This code runs from RAM
        and     #$EE            ; RAM doesn't change during bank switch!
        ora     BANK_BITS       ; (BANK_BITS set before calling)
        sta     VIA2_PCR
        rts
```

#### Strategy 2: Jump Table in All Banks

Ensure the same addresses in each bank contain compatible jump instructions:

```text
All banks at $FFF0:
┌─────────────────────────┐
│ Bank 0: JMP USER_START_0│
├─────────────────────────┤
│ Bank 1: JMP USER_START_1│
├─────────────────────────┤
│ Bank 2: JMP USER_START_2│
├─────────────────────────┤
│ Bank 3: JMP MONITOR     │
└─────────────────────────┘

After switching, all banks have a valid JMP at $FFF0!
```

#### Strategy 3: Common Entry Point

Put a small "trampoline" at the same address in every bank:

```asm
; At $8000 in EVERY bank:
BANK_ENTRY:
        jmp     REAL_CODE       ; Different REAL_CODE per bank
```

---

## Practical Example: Reading from Another Bank

Let's say you want to read a byte from Bank 2 while running in Bank 3:

```asm
;===============================================================================
; READ_BANK2_BYTE - Read a byte from Bank 2
;-------------------------------------------------------------------------------
; Input:
;   X/Y = Address in Bank 2 (low/high)
; Output:
;   A = Byte read
; Note:
;   This routine must run from RAM!
;===============================================================================
READ_BANK2_BYTE:
        ; Save the address
        stx     ADDR_LO
        sty     ADDR_HI
        
        ; Switch to Bank 2
        lda     VIA2_PCR
        and     #$EE            ; Clear bank bits
        ora     #$10            ; Set CB1C for Bank 2
        sta     VIA2_PCR
        
        ; Read the byte (we're now in Bank 2!)
        lda     (ADDR_LO)       ; Read using indirect addressing
        pha                     ; Save the byte
        
        ; Switch back to Bank 3
        lda     VIA2_PCR
        ora     #$11            ; Set both bits for Bank 3
        sta     VIA2_PCR
        
        ; Return the byte
        pla
        rts
```

**Critical:** This routine MUST be copied to RAM before use! If it runs from ROM, the code will "disappear" when you switch banks.

---

## How the WDC Firmware Uses Banking

### Boot Process

1. CPU resets, fetches vector from $FFFC-$FFFD
2. Pull-up resistors ensure Bank 3 is selected
3. WDC firmware initializes hardware
4. Monitor waits for commands

### Flash Programming

When programming user banks (0-2), the firmware:

1. Copies flash programming code to RAM
2. Switches to target bank
3. Performs flash operations
4. Switches back to Bank 3

### User Program Execution

When you load a program to a user bank:

1. Monitor receives program via USB
2. Switches to target bank
3. Programs flash
4. Can jump to user code (may not return!)

---

## Common Pitfalls

### Pitfall 1: Forgetting You're in ROM

```asm
; WRONG - This code is in ROM!
SWITCH_BANK:
        lda     #$01
        sta     VIA2_PCR        ; Oops, this ROM just vanished!
        jsr     DO_SOMETHING    ; Where is DO_SOMETHING now??
        rts
```

### Pitfall 2: Not Preserving Other PCR Bits

```asm
; WRONG - Destroys CA2/CB2 settings!
        lda     #$11            ; Bank 3
        sta     VIA2_PCR        ; Lost all other settings!

; CORRECT - Preserve other bits
        lda     VIA2_PCR
        and     #$EE            ; Keep CA2/CB2 settings
        ora     #$11            ; Add bank bits
        sta     VIA2_PCR
```

### Pitfall 3: Interrupts During Bank Switch

```asm
; WRONG - Interrupt could fire during switch!
        sta     VIA2_PCR        ; Switch bank
        ; <-- IRQ fires here, vectors point to wrong bank!
        
; CORRECT - Disable interrupts
        sei                     ; Disable IRQ
        sta     VIA2_PCR        ; Switch bank
        ; Do your work in new bank
        sta     VIA2_PCR        ; Switch back
        cli                     ; Re-enable IRQ
```

---

## Summary

Key points about ROM banking:

| Concept | Detail |
| --------- | -------- |
| **Total Flash** | 128KB divided into 4 × 32KB banks |
| **Visible at once** | Only one 32KB bank ($8000-$FFFF) |
| **Selection method** | VIA2 PCR register at $7FEC |
| **Control bits** | CA1C (bit 0) and CB1C (bit 4) |
| **Default bank** | Bank 3 (WDC firmware) on reset |
| **LED indicators** | FA15 and FAMS show current bank |
| **Main danger** | Code disappears when switching! |
| **Safe approach** | Execute switch code from RAM |

---

## Hands-On Exercises

### Exercise 1: Calculate PCR Values

What PCR value selects Bank 2 while preserving CA2 output mode ($0C)?

**Hint:** Bank 2 needs CB1C=1, CA1C=0. CA2 output mode uses bits 1-3.

### Exercise 2: Design a Bank Switcher

Write a routine that:

1. Saves the current bank
2. Switches to a new bank (in A register)
3. Returns (to RAM-based caller)

### Exercise 3: LED Prediction

You read $01 from VIA2_PCR. Which bank is selected? Which LEDs are lit?

---

**Answers:**

**Exercise 1:**

```text
CA2 output mode = $0C = %00001100 (bits 2-3 set)
Bank 2 = CB1C=1, CA1C=0 = %00010000

Combined: $0C OR $10 = $1C = %00011100

PCR = $1C selects Bank 2 while keeping CA2 in output mode.
```

**Exercise 2:**

```asm
; In RAM at $0200
BANK_SWITCHER:
        pha                     ; Save new bank
        lda     VIA2_PCR
        and     #$11            ; Isolate current bank bits
        sta     OLD_BANK        ; Save for later
        
        lda     VIA2_PCR
        and     #$EE            ; Clear bank bits
        sta     TEMP
        
        pla                     ; Get new bank (0-3)
        ; Convert to PCR bits (0→$00, 1→$01, 2→$10, 3→$11)
        tax
        lda     BANK_TABLE,x
        ora     TEMP
        sta     VIA2_PCR
        rts

BANK_TABLE:
        .byte   $00, $01, $10, $11
```

**Exercise 3:**

```text
PCR = $01 = %00000001
       CB1C (bit 4) = 0
       CA1C (bit 0) = 1

Bank = 1

LEDs: FA15 = OFF (A15=0), FAMS = ON (AMS=0)
Pattern: ○ ● (Bank 1)
```

---

## Next Steps

- [Flash Programming](flash-programming.md) - How to write to Flash ROM
- [Boot Sequence](../architecture/boot-sequence.md) - Startup with Bank 3
- [VIA Overview](via-overview.md) - More VIA register details

---

📚 **Related Documentation:**

- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [SST39SF040 Datasheet](../../datasheets/SST39SFXXXA.pdf) - Flash ROM chip
- [W65C22 Datasheet](../../datasheets/w65c22.pdf) - VIA details
