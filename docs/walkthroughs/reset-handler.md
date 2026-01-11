# Code Walkthrough: Reset Handler

## Introduction

When you press the reset button on your W65C02SXB, or when you first apply power, something magical happens: the CPU wakes up and starts executing code. But how does it know *where* to start?

The **Reset Handler** is the answer. It's the very first piece of code that runs, and understanding it is essential to understanding how the entire system boots.

In this walkthrough, we'll trace the complete journey from "CPU wakes up" to "system ready for commands."

## Prerequisites

Before diving in, make sure you understand:

- [65C02 Registers](../concepts/registers.md) - CPU state basics
- [The Stack](../concepts/stack.md) - JSR/RTS mechanics
- [Memory Map](../architecture/memory-map.md) - where things live in memory

---

## The Big Picture

Here's what happens when you reset the W65C02SXB:

```text
┌─────────────────────────────────────────────────────────────────┐
│                     RESET SEQUENCE                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. CPU reads RESET vector at $FFFC-$FFFD                       │
│           │                                                     │
│           ▼                                                     │
│  2. Jump to $8115 (RESET_HANDLER)                               │
│           │                                                     │
│           ▼                                                     │
│  3. JSR SAVE_CPU_STATE ($811B)                                  │
│        • Save registers to RAM                                  │
│        • Detect CPU type                                        │
│        • Initialize interrupt vectors                           │
│        • Initialize VIA hardware                                │
│           │                                                     │
│           ▼                                                     │
│  4. JMP to main loop ($81A9)                                    │
│        • Copy zero page state                                   │
│        • Wait for USB sync bytes ($55, $AA)                     │
│        • Process commands                                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## How the CPU Finds the Reset Handler

### The Reset Vector

When the 65C02 comes out of reset, it doesn't just start at address $0000. Instead, it reads a **vector** - a pointer to where the code actually lives.

The reset vector is at addresses **$FFFC-$FFFD** (the second-to-last two bytes in the entire address space):

```text
Memory at top of ROM:
$FFFA  ┌────────────┐
       │    $04     │ ◄── NMI vector low byte
$FFFB  ├────────────┤
       │    $81     │ ◄── NMI vector high byte  → $8104
$FFFC  ├────────────┤
       │    $15     │ ◄── RESET vector low byte
$FFFD  ├────────────┤
       │    $81     │ ◄── RESET vector high byte → $8115
$FFFE  ├────────────┤
       │    $00     │ ◄── IRQ vector low byte
$FFFF  └────────────┘
       │    $81     │ ◄── IRQ vector high byte  → $8100
```

The CPU reads $FFFC (gets $15) and $FFFD (gets $81), combines them into **$8115**, and jumps there.

### Why Use Vectors?

Why not just start at a fixed address? Vectors provide **flexibility**:

- Different firmware can use different entry points
- The ROM can be at any address (as long as vectors point to it)
- Industry standard for 6502 family processors

---

## Location in Code

📁 [src/main.s](../../src/main.s) - `RESET_HANDLER` at $8115

The vector table is defined at the end of the ROM:

```asm
        .segment "VECTORS"
        
        .word   NMI_HANDLER             ; $FFFA-$FFFB: NMI vector
        .word   RESET_HANDLER           ; $FFFC-$FFFD: RESET vector  
        .word   IRQ_HANDLER             ; $FFFE-$FFFF: IRQ/BRK vector
```

---

## The Code

The Reset Handler itself is remarkably simple - just two instructions!

```asm
;===============================================================================
; RESET_HANDLER - System Reset Handler
;===============================================================================
; Location: $8115
;
; What does this routine do?
;   Entry point after power-on or hardware reset. Initializes the system
;   by calling SAVE_CPU_STATE, then jumps to the main command loop.
;
; CPU state on entry:
;   - Interrupts disabled (I flag set)
;   - Decimal mode undefined
;   - A, X, Y contain random values
;   - Stack pointer undefined
;
; Note: The 65C02 automatically disables interrupts on reset
;===============================================================================

RESET_HANDLER:
        jsr     SAVE_CPU_STATE          ; $8115: JSR $811B
        jmp     $81A9                   ; $8118: JMP to main init
```

That's it! But don't let the simplicity fool you - `SAVE_CPU_STATE` does a *lot* of work.

---

## Step-by-Step Analysis

### Step 1: CPU Wakes Up

When reset occurs, the 65C02:

1. Finishes any current instruction
2. Sets the **Interrupt Disable flag** (I = 1)
3. Reads the reset vector from $FFFC-$FFFD
4. Loads that address into the Program Counter
5. Begins executing at that address

```text
CPU State After Reset:
┌─────────────────────────────────────────┐
│  A  = ??  (undefined/random)            │
│  X  = ??  (undefined/random)            │
│  Y  = ??  (undefined/random)            │
│  SP = ??  (undefined, often $00 or $FF) │
│  P  = --1--1--  (I=1, others undefined) │
│  PC = $8115 (from reset vector)         │
└─────────────────────────────────────────┘
```

**Important:** The stack pointer is *not* initialized by hardware! The firmware must set it up.

---

### Step 2: JSR SAVE_CPU_STATE

```asm
        jsr     SAVE_CPU_STATE          ; $8115: JSR $811B
```

This calls the `SAVE_CPU_STATE` routine, which does extensive initialization:

| Task                   | What It Does                                 |
| ---------------------- | -------------------------------------------- |
| Save registers         | Stores A, X, Y, SP, P to RAM ($7E00-$7E0C)   |
| Clear decimal mode     | Executes `CLD` for safe arithmetic           |
| Detect CPU type        | Tests if NMOS 6502 or CMOS 65C02             |
| Init interrupt vectors | Sets up indirect vectors at $7E70-$7E73      |
| Initialize hardware    | Calls $8476 to set up VIA chips              |

For a complete breakdown, see [CPU State Save](cpu-state-save.md).

After `SAVE_CPU_STATE` returns, the system is properly initialized:

```text
CPU State After SAVE_CPU_STATE:
┌─────────────────────────────────────────┐
│  A  = entry marker (1 for reset)        │
│  X  = varies                            │
│  Y  = varies                            │
│  SP = valid (hardware initialized)      │
│  P  = -------- (I=1, D=0)               │
│  PC = $8118 (returned from JSR)         │
├─────────────────────────────────────────┤
│  RAM $7E00-$7E0C = saved CPU state      │
│  RAM $7E10 = CPU type (0=NMOS, 1=CMOS)  │
│  RAM $7E70-$7E73 = interrupt vectors    │
│  VIA1, VIA2 = configured                │
└─────────────────────────────────────────┘
```

---

### Step 3: JMP to Main Loop

```asm
        jmp     $81A9                   ; $8118: JMP to main init
```

Unlike `JSR`, the `JMP` instruction doesn't save a return address. This is a one-way trip to the main firmware loop.

#### What's at $81A9?

The code at $81A9 is the **main command loop**. Let's disassemble the first few bytes:

```asm
; $81A9 - Main initialization and command loop
; Disassembly context from code_remainder.s ($81A9–$853B)

$81A9:  ldx     #$04            ; Copy 5 bytes from zero page
$81AB:  lda     $00,x           ; Read from $00-$04
$81AD:  sta     $7E14,x         ; Store to $7E14-$7E18
$81B0:  dex
$81B1:  bpl     $81AB           ; Loop until done

; Wait for USB sync
$81B3:  jsr     $84CB           ; Call USB_RECEIVE_BYTE
$81B6:  cmp     #$55            ; First sync byte?
$81B8:  bne     $81B3           ; No, keep waiting

$81BA:  jsr     $84CB           ; Get second byte
$81BD:  cmp     #$AA            ; Second sync byte?
$81BF:  bne     $81B6           ; No, restart sync

; Send acknowledgment
$81C1:  lda     #$CC            ; Acknowledgment byte
$81C3:  jsr     $84F0           ; Call USB_SEND_BYTE

; Get command number
$81C6:  jsr     $84CB           ; Get command byte
$81C9:  sec
$81CA:  sbc     #$00            ; Adjust command number
$81CC:  cmp     #$0A            ; Valid command (0-9)?
$81CE:  bcs     $81B3           ; No, restart

; Jump to command handler via table
$81D0:  asl     a               ; Multiply by 2 (word index)
$81D1:  tax                     ; Index into table
$81D2:  lda     #$81            ; Return address high
$81D4:  pha
$81D5:  lda     #$B2            ; Return address low ($81B3-1)
$81D7:  pha
$81D8:  lda     $81E2,x         ; Get handler address high
$81DB:  pha
$81DC:  lda     $81E1,x         ; Get handler address low
$81DF:  pha
$81E0:  rts                     ; "Return" to handler (trick!)
```

---

## The Sync Protocol

Before processing commands, the firmware waits for a specific byte sequence from the USB host:

```text
┌────────────────────────────────────────────────────────────────┐
│                    USB SYNC PROTOCOL                           │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│   PC/Host                           W65C02SXB                  │
│      │                                   │                     │
│      │──── Send $55 ────────────────────►│                     │
│      │                                   │ (waiting for $55)   │
│      │──── Send $AA ────────────────────►│                     │
│      │                                   │ (got sync!)         │
│      │◄─── Receive $CC ──────────────────│                     │
│      │                                   │ (acknowledgment)    │
│      │──── Send command ────────────────►│                     │
│      │                                   │ (process command)   │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

The sync bytes `$55` and `$AA` are chosen because:

- `$55` = `01010101` in binary (alternating bits)
- `$AA` = `10101010` in binary (inverse of $55)

This pattern helps detect communication errors and ensures synchronization.

---

## The Command Table

After sync, the firmware reads a command number (0-9) and jumps to the appropriate handler:

```asm
; Command handler table at $81E1
; Each entry is a 2-byte address (low, high)

$81E1:  .word   $81F4           ; Command 0: Version/Info
$81E3:  .word   $81F9           ; Command 1: Write memory
$81E5:  .word   $822C           ; Command 2: Read memory  
$81E7:  .word   $82AE           ; Command 3: Execute
$81E9:  .word   $8306           ; Command 4: Flash erase
$81EB:  .word   $8398           ; Command 5: Flash program
$81ED:  .word   $83CB           ; Command 6: (reserved)
$81EF:  .word   $83CB           ; Command 7: (reserved)
$81F1:  .word   $83DE           ; Command 8: Get status
$81F3:  .word   $83EF           ; Command 9: Set bank
```

---

## Why JSR Then JMP?

You might wonder: why not just `JMP SAVE_CPU_STATE` and have that routine `JMP $81A9`?

The reason is **flexibility**. Using `JSR`:

1. `SAVE_CPU_STATE` can be called from multiple places (reset, BRK, etc.)
2. It's a reusable subroutine
3. The caller decides what to do next

After returning from `SAVE_CPU_STATE`, the reset handler uses `JMP` because:

1. We never want to return from the main loop
2. It saves 3 bytes of stack space
3. The main loop runs forever

---

## Memory Map During Reset

```text
BEFORE RESET:
$0000-$7FFF │ RAM (contents undefined/random)      │
$8000-$FFFF │ ROM (firmware code)                  │

AFTER RESET_HANDLER completes:
$0000-$00FF │ Zero Page (partially saved to $7E14) │
$0100-$01FF │ Stack (SP initialized)               │
$7E00-$7E0C │ Saved CPU state                      │
$7E10       │ CPU type flag                        │
$7E14-$7E18 │ Saved zero page $00-$04              │
$7E70-$7E73 │ Indirect interrupt vectors           │
$7FE0-$7FEF │ VIA2 (configured for USB)            │
```

---

## Interrupt Handlers (Bonus)

While we're here, let's look at the other two handlers:

### IRQ Handler ($8100)

```asm
IRQ_HANDLER:
        jmp     ($7E70)         ; Jump indirect through RAM vector
```

Uses **indirect addressing** - the actual handler address is read from RAM at $7E70-$7E71. This allows changing the IRQ handler at runtime.

### NMI Handler ($8104)

```asm
NMI_HANDLER:
        jmp     ($7E72)         ; Jump indirect through RAM vector
```

Same technique for NMI. Default handlers are set by `SAVE_CPU_STATE`:

| Vector | RAM Address | Default Handler |
|--------|-------------|-----------------|
| IRQ    | $7E70-$7E71 | $8404           |
| NMI    | $7E72-$7E73 | $841E           |

---

## Summary

| Step | Address     | What Happens                               |
| ---- | ----------- | ------------------------------------------ |
| 1    | $FFFC-$FFFD | CPU reads reset vector ($8115)             |
| 2    | $8115       | `JSR SAVE_CPU_STATE`                       |
| 3    | $811B       | Save registers, detect CPU, init hardware  |
| 4    | $8118       | `JMP $81A9` to main loop                   |
| 5    | $81A9       | Save zero page, wait for USB sync          |
| 6    | $81B3+      | Process commands in loop                   |

### Key Takeaways

1. **Vectors are pointers** - The CPU reads addresses from fixed locations
2. **Reset doesn't initialize SP** - Firmware must set up the stack
3. **Two-stage initialization** - `SAVE_CPU_STATE` then main loop
4. **Indirect vectors** - RAM-based vectors allow runtime flexibility
5. **Sync protocol** - $55/$AA ensures clean communication start

---

## Next Steps

- Deep dive into [CPU State Save](cpu-state-save.md) for register saving details
- Learn about the [Boot Sequence](../architecture/boot-sequence.md) overview
- Explore [USB Communication](usb-communication.md) for the sync protocol

---

## Hands-on Exercise

Try to answer these questions:

1. **Vector math**: If the reset vector contained $00 $C0 instead of $15 $81, where would the CPU start executing?

2. **Why JMP not JSR?**: What would happen if we used `JSR $81A9` instead of `JMP $81A9`?

3. **Sync bytes**: Why do you think $55 and $AA were chosen as sync bytes? What makes them special?

---

**Answers:**

1. The CPU would start at $C000 (low byte $00, high byte $C0). Little-endian format means low byte first!

2. It would work initially, but every iteration through the main loop would push 2 more bytes onto the stack. Eventually, the stack would overflow and crash the system.

3. $55 = 01010101 and $AA = 10101010 are bit-inverse patterns. They're easy to detect even with noise, and receiving both in sequence confirms a clean communication channel. They're also visually distinctive in hex dumps.
