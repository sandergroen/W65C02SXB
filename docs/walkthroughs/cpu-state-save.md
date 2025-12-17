# Code Walkthrough: CPU State Save

## Introduction

When you're debugging code on the W65C02SXB, you need to know what's happening inside the CPU. What value is in the Accumulator? What's on the stack? Is the Zero flag set?

The **SAVE_CPU_STATE** routine captures all of this information and stores it in RAM where the monitor can display it. This routine runs:

- At **power-on/reset** - to initialize the system
- On **BRK instruction** - when your code hits a breakpoint
- On **IRQ/NMI** - when interrupts occur

Understanding this routine teaches you important concepts:

- How to save and restore CPU state
- Stack manipulation techniques
- CPU feature detection
- Indirect interrupt vectors

## Prerequisites

Before diving in, make sure you understand:

- [65C02 Registers](../concepts/registers.md) - especially the P register (flags)
- [The Stack](../concepts/stack.md) - push, pull, and stack pointer
- [Interrupts](../concepts/interrupts.md) - IRQ, NMI, BRK basics

---

## Overview

The routine does four main things:

```text
┌─────────────────────────────────────────────────────────────┐
│                    SAVE_CPU_STATE                           │
├─────────────────────────────────────────────────────────────┤
│  1. Save CPU registers to RAM ($7E00-$7E0F)                 │
│  2. Detect CPU type (NMOS 6502 vs CMOS 65C02)               │
│  3. Initialize indirect interrupt vectors                    │
│  4. Set up hardware via $8476                               │
└─────────────────────────────────────────────────────────────┘
```

## Location in Code

📁 [src/main.s](../../src/main.s) - `SAVE_CPU_STATE` at $811B

---

## RAM Locations Used

The routine saves CPU state to these addresses:

| Address | Content | Description |
|---------|---------|-------------|
| $7E00 | A | Accumulator value |
| $7E02 | X | X register value |
| $7E04 | Y | Y register value |
| $7E0A | SP | Stack Pointer value |
| $7E0C | P | Processor Status (flags) |
| $7E10 | CPU Type | 0=NMOS 6502, 1=CMOS 65C02 |

Additional status bytes:

| Address | Purpose |
|---------|---------|
| $7E01, $7E03, $7E05 | High bytes (always $00 for 8-bit values) |
| $7E0B | Entry type flag |
| $7E0D | Status flag |
| $7E11, $7E12 | Additional status bytes |
| $7E19, $7E1A | Temporary flags |

---

## The Code

Here's the complete routine with detailed comments:

```asm
;===============================================================================
; SAVE_CPU_STATE - Save CPU State and Detect Features
;===============================================================================
; Location: $811B
;
; What does this routine do?
;   Captures the CPU state at the moment it's called and stores it in RAM.
;   Also detects whether we're running on a CMOS 65C02 or NMOS 6502.
;
; Entry points:
;   $811B - Normal entry (from RESET)
;   $8121 - Alternate entry (from BRK/IRQ)
;
; Outputs:
;   CPU state saved to $7E00-$7E12
;   Interrupt vectors initialized at $7E70-$7E73
;===============================================================================

SAVE_CPU_STATE:
        php                     ; $811B: Save P (flags) to stack
        pha                     ; $811C: Save A to stack
        lda     #$01            ; $811D: A = 1 (reset entry marker)
        bra     @continue       ; $811F: Skip alternate entry
        
; Alternate entry point for BRK/IRQ (A = 0)
        php                     ; $8121: Save P
        pha                     ; $8122: Save A
        
@continue:
        sei                     ; $8123: Disable interrupts
        cld                     ; $8124: Clear decimal mode
        
        stz     $7E1A           ; $8125: Clear temporary flags
        stz     $7E19           ; $8128:
        
        stx     $7E02           ; $812B: Save X register
        sty     $7E04           ; $812E: Save Y register
        
        plx                     ; $8131: Pop saved A into X
        stx     $7E00           ; $8132: Store original A
        
        ply                     ; $8135: Pop saved P into Y
        sty     $7E0C           ; $8136: Store original P (flags)
        
        pha                     ; $8139: Push entry marker
        tsx                     ; $813A: Get stack pointer
        inx                     ; $813B: Adjust for...
        inx                     ; $813C: ...the values...
        inx                     ; $813D: ...we pushed (3 total)
        stx     $7E0A           ; $813E: Save adjusted SP
        
        ; Initialize status bytes
        lda     #$01
        sta     $7E0B           ; $8143: Entry type flag
        
        lda     #$00
        sta     $7E01           ; $8148: Clear high bytes
        sta     $7E03           ; $814B:
        sta     $7E05           ; $814E:
        sta     $7E08           ; $8151:
        sta     $7E09           ; $8154:
        sta     $7E0E           ; $8157:
        sta     $7E0F           ; $815A:
        
        lda     #$01
        sta     $7E0D           ; $815F: Set status flag
        
        ; CPU Feature Detection (see below)
        sec                     ; $8162: Set carry
        .byte   $FB             ; $8163: WAI instruction
        clc                     ; $8164: Clear carry
        .byte   $FB             ; $8165: WAI again
        
        ldx     #$00            ; $8166: Assume NMOS (X=0)
        bcc     @detected       ; $8168: If carry clear, it's NMOS
        inx                     ; $816A: Else X=1 (65C02)
        
@detected:
        .byte   $FB             ; $816B: One more WAI
        stx     $7E10           ; $816C: Store CPU type
        
        pla                     ; $816F: Get entry marker
        beq     @skip_vectors   ; $8170: Skip if A=0 (not reset)
        
        ; Initialize indirect interrupt vectors
        ; Sets $7EF8-$7EFF to point to handlers
        lda     #$10
        ldx     #$06
@loop_low:
        sta     $7EF8,x         ; Write low bytes
        dex
        dex
        bne     @loop_low
        
        lda     #$81
        ldx     #$06
@loop_high:
        sta     $7EF9,x         ; Write high bytes
        dex
        dex
        bne     @loop_high
        
@skip_vectors:
        lda     #$01
        sta     $7E11           ; Set status
        dec     a               ; A = 0
        sta     $7E12           ; Clear counter
        
        ; Set up main IRQ/NMI indirect vectors
        lda     #$04
        sta     $7E70           ; IRQ vector low = $04
        lda     #$84
        sta     $7E71           ; IRQ vector high = $84 → $8404
        
        lda     #$1E
        sta     $7E72           ; NMI vector low = $1E
        lda     #$84
        sta     $7E73           ; NMI vector high = $84 → $841E
        
        jsr     $8476           ; Initialize hardware
        rts                     ; Return
```

---

## Step-by-Step Analysis

### Step 1: Save Registers to Stack

```asm
        php                     ; Save P (flags) to stack
        pha                     ; Save A to stack
        lda     #$01            ; Entry marker (1 = reset)
        bra     @continue
```

The first thing we do is save P and A to the stack. Why P first? Because subsequent instructions will modify the flags!

```text
Stack after PHP and PHA:
    ┌───────────────┐
$FD │ Original A    │ ◄── Most recent push
    ├───────────────┤
$FE │ Original P    │
    ├───────────────┤
$FF │   (empty)     │
    └───────────────┘
```

The `LDA #$01` sets a marker so we know this is a reset entry (not a BRK/IRQ).

---

### Step 2: Disable Interrupts and Clear Decimal Mode

```asm
@continue:
        sei                     ; Disable interrupts
        cld                     ; Clear decimal mode
```

Two critical safety steps:

1. **SEI** - Prevents interrupts from occurring while we're in the middle of saving state
2. **CLD** - Clears decimal mode flag (the 65C02 might be in decimal mode from user code)

Why `CLD`? In decimal mode, ADC and SBC behave differently. The firmware assumes binary mode, so we clear it immediately.

---

### Step 3: Save X and Y Directly

```asm
        stx     $7E02           ; Save X register
        sty     $7E04           ; Save Y register
```

X and Y can be stored directly to memory - no need to go through A. Simple and efficient!

---

### Step 4: Retrieve A and P from Stack

```asm
        plx                     ; Pop saved A into X
        stx     $7E00           ; Store it
        
        ply                     ; Pop saved P into Y
        sty     $7E0C           ; Store it
```

Here's a clever trick: we use `PLX` to pull the saved A value into X, then store X to memory. Same with P into Y.

Why not `PLA`? Because A might be needed for the entry marker. By using X and Y, we preserve A's value.

---

### Step 5: Calculate Original Stack Pointer

```asm
        pha                     ; Push entry marker (1 byte)
        tsx                     ; Get current SP
        inx                     ; +1
        inx                     ; +2
        inx                     ; +3
        stx     $7E0A           ; Save adjusted SP
```

This is subtle! We want to save the SP value as it was *before* this routine started pushing things.

At this point we've pushed 1 byte (the entry marker). So:

```text
Original SP = Current SP + 3
              (marker + return address from JSR)
```

Wait, that's only 3, but JSR pushes 2 bytes for the return address. The math works out because we already popped P and A.

---

### Step 6: CPU Type Detection

```asm
        sec                     ; Set carry flag
        .byte   $FB             ; WAI instruction (opcode $FB)
        clc                     ; Clear carry flag
        .byte   $FB             ; WAI again
        
        ldx     #$00            ; Assume NMOS
        bcc     @detected       ; Branch if carry still clear
        inx                     ; Else 65C02, X=1
```

This is fascinating! The `WAI` (Wait for Interrupt) instruction exists only on the **65C02**. On the original **NMOS 6502**, opcode $FB is an illegal instruction that does something undefined.

Here's the detection logic:

| CPU Type | What $FB Does | Carry After | Result |
|----------|---------------|-------------|--------|
| NMOS 6502 | Undefined (often NOP-like) | Stays as set (1 or 0) | May vary |
| CMOS 65C02 | WAI - waits, then continues | Preserved from before | X = 1 |

The pattern SEC → WAI → CLC → WAI helps distinguish the behavior.

---

### Step 7: Initialize Indirect Interrupt Vectors

```asm
        ; IRQ handler at $8404
        lda     #$04
        sta     $7E70           ; Low byte
        lda     #$84
        sta     $7E71           ; High byte
        
        ; NMI handler at $841E
        lda     #$1E
        sta     $7E72           ; Low byte
        lda     #$84
        sta     $7E73           ; High byte
```

The firmware uses **indirect interrupt vectors** in RAM. Look at the main interrupt handlers:

```asm
IRQ_HANDLER:
        jmp     ($7E70)         ; Jump to address stored at $7E70-$7E71
        
NMI_HANDLER:
        jmp     ($7E72)         ; Jump to address stored at $7E72-$7E73
```

By storing vectors in RAM, the firmware can change interrupt handlers at runtime!

```text
┌─────────────────────────────────────────────────────────────┐
│ Interrupt Flow:                                             │
│                                                             │
│  IRQ occurs                                                 │
│      │                                                      │
│      ▼                                                      │
│  CPU reads $FFFE-$FFFF → $8100                              │
│      │                                                      │
│      ▼                                                      │
│  $8100: JMP ($7E70)                                         │
│      │                                                      │
│      ▼                                                      │
│  Read $7E70-$7E71 → $8404                                   │
│      │                                                      │
│      ▼                                                      │
│  Execute handler at $8404                                   │
└─────────────────────────────────────────────────────────────┘
```

---

## Memory Map Visualization

After `SAVE_CPU_STATE` runs:

```text
$7E00  ┌──────────────┐
       │ A register   │ $7E00 (8-bit value, $7E01 = $00 padding)
$7E02  ├──────────────┤
       │ X register   │ $7E02 (8-bit value, $7E03 = $00 padding)
$7E04  ├──────────────┤
       │ Y register   │ $7E04 (8-bit value, $7E05 = $00 padding)
$7E06  ├──────────────┤
       │ (reserved)   │ $7E06-$7E09
$7E0A  ├──────────────┤
       │ SP value     │ $7E0A
$7E0B  ├──────────────┤
       │ Entry flag   │ $7E0B (1=reset, 0=BRK/IRQ)
$7E0C  ├──────────────┤
       │ P (status)   │ $7E0C
$7E0D  ├──────────────┤
       │ Flags        │ $7E0D-$7E0F
$7E10  ├──────────────┤
       │ CPU type     │ $7E10 (0=NMOS, 1=CMOS)
       └──────────────┘

$7E70  ┌──────────────┐
       │ IRQ low      │ $7E70 ($04)
$7E71  ├──────────────┤
       │ IRQ high     │ $7E71 ($84) → Handler at $8404
$7E72  ├──────────────┤
       │ NMI low      │ $7E72 ($1E)
$7E73  ├──────────────┤
       │ NMI high     │ $7E73 ($84) → Handler at $841E
       └──────────────┘
```

---

## Why This Matters

### For Debugging

When your program crashes or hits a BRK instruction, the monitor can show you:

```text
PC=$1234  A=$55  X=$00  Y=$FF  SP=$F8  P=NV-BDIZC
                                         10100010
```

All those values came from the RAM locations we just filled!

### For Understanding Interrupts

The indirect vector technique is powerful:

```asm
; Want to install your own IRQ handler?
        lda     #<my_irq_handler
        sta     $7E70
        lda     #>my_irq_handler
        sta     $7E71
        ; Done! Your handler will be called on IRQ
```

### For Portability

The CPU detection allows code to work on both NMOS 6502 and CMOS 65C02:

```asm
        lda     $7E10           ; Get CPU type
        beq     @nmos_path      ; 0 = NMOS 6502
        ; ... use 65C02 instructions ...
@nmos_path:
        ; ... use only NMOS instructions ...
```

---

## Summary

| Step | What Happens |
|------|--------------|
| 1 | Save P and A to stack (preserve original values) |
| 2 | Disable interrupts and clear decimal mode |
| 3 | Store X and Y directly to RAM |
| 4 | Retrieve P and A from stack, store to RAM |
| 5 | Calculate and store original SP |
| 6 | Detect CPU type using WAI instruction |
| 7 | Initialize indirect interrupt vectors |
| 8 | Call hardware initialization |

### Key Takeaways

1. **Save flags first** - P must be saved before any instruction modifies it
2. **Stack manipulation** - Push/pull lets you move values between registers
3. **Indirect vectors** - RAM-based vectors allow runtime handler changes
4. **CPU detection** - Use undefined opcodes to detect CPU variants
5. **SP calculation** - Account for all pushes when saving stack pointer

---

## Next Steps

- Study the [Reset Handler](reset-handler.md) to see how this routine is called
- Learn about [Interrupts](../concepts/interrupts.md) for more on IRQ/NMI
- Explore the [Boot Sequence](../architecture/boot-sequence.md) for the full startup flow

---

## Hands-on Exercise

Try to answer these questions:

1. **Why is PHP before PHA?** What would happen if we did PHA first?

2. **Stack math**: If SP was $FC when SAVE_CPU_STATE was called via JSR, what value gets stored in $7E0A?

3. **Modify the IRQ handler**: What bytes would you write to $7E70-$7E71 to make IRQ jump to $C000?

---

**Answers:**

1. PHP must come first because PHA (and LDA) modifies the Z and N flags. If we did PHA first, we'd save the wrong P value.

2. JSR pushes 2 bytes (return address), then we push P and A (2 more).
   SP after pushes: $FC - 4 = $F8.
   After our routine pulls P and A: $FA.
   After pushing marker: $F9.
   TSX gives $F9, then INX×3 = $FC ✓

3. To jump to $C000: `$7E70 = $00` (low byte), `$7E71 = $C0` (high byte)
