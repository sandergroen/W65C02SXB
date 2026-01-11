# Implementation Guide: ROM Banking in the Firmware

## Introduction

The W65C02SXB has **128KB of Flash ROM** organized into **4 independent 32KB banks**. Only one bank is visible at a time in the CPU's address space ($8000-$FFFF).

This guide explains:
- Why ROM banking exists
- How it works physically
- How the firmware implements it
- How to write your own banking code

## Prerequisites

You should understand:
- [Memory Map](memory-map.md) - How RAM and ROM are organized
- [VIA (W65C22) Overview](../hardware/via-overview.md) - VIA registers and ports
- [ROM Banking Hardware](../hardware/rom-banking.md) - The physical design

**Code Location:** `src/banking.s` ($8529-$8530)

---

## Overview: The Problem ROM Banking Solves

### Standard 6502 Systems

Most 6502 systems have:
- 64KB total addressable memory ($0000-$FFFF)
- Fixed ROM at top ($8000-$FFFF)
- Fixed RAM at bottom ($0000-$7FFF)

**Size limit:** You can only fit 32KB of code in ROM!

### The W65C02SXB Solution

The W65C02SXB extends this with:
- 128KB total Flash ROM (4 banks × 32KB each)
- ROM banking system
- Only one bank visible at a time
- Can switch banks at runtime

**Advantage:** 128KB of available code space!

---

## Physical Implementation

### Hardware Connections

ROM bank selection is controlled by **VIA2 Peripheral Control Register (PCR)** bits CA1 and CB1:

```
        ┌─────────────────────────────────────┐
        │        128KB Flash ROM               │
        │  ┌──────────────────────────────┐   │
        │  │  Bank 0 ($00000-$07FFF)     │   │
        │  │  Bank 1 ($08000-$0FFFF)     │   │
        │  │  Bank 2 ($10000-$17FFF)     │   │
        │  │  Bank 3 ($18000-$1FFFF)     │   │
        │  └──────────────────────────────┘   │
        └──────┬───────────────────┬──────────┘
               │                   │
        Address lines A15 and A16 ─┤
               │                   │
        ┌──────┴───────────────────┴──────────┐
        │      W65C22 VIA2 (PCR Register)     │
        │      $7FEC                           │
        │                                      │
        │  Bit CA1 → controls A16              │
        │  Bit CB1 → controls A15              │
        └──────────────────────────────────────┘
```

### Bank Selection Table

| PCR Bits | A16 | A15 | Bank | Address Range | Usage |
|----------|-----|-----|------|---------------|-------|
| CA1=0, CB1=0 | 0 | 0 | 0 | $00000-$07FFF | User programs |
| CA1=0, CB1=1 | 0 | 1 | 1 | $08000-$0FFFF | User programs |
| CA1=1, CB1=0 | 1 | 0 | 2 | $10000-$17FFF | User programs |
| CA1=1, CB1=1 | 1 | 1 | 3 | $18000-$1FFFF | **WDC firmware (current)** |

### Memory Map With Banking

```
CPU Address Space ($0000-$FFFF):

$0000-$7FFF  │ RAM (32KB SRAM - always visible)    │
             ├────────────────────────────────────┤
$7F80-$7F8F  │ ACIA1 (W65C51N)                    │
$7FA0-$7FAF  │ PIA1 (W65C21)                      │
$7FC0-$7FCF  │ VIA1 (W65C22)                      │
$7FE0-$7FEF  │ VIA2 (W65C22) ← PCR at $7FEC      │
             ├────────────────────────────────────┤
$8000-$FFFF  │ ROM Window (32KB, bank-switchable) │
             │                                    │
             │ PCR bits CA1/CB1 select which:     │
             │ • Bank 0 ($00000-$07FFF)           │
             │ • Bank 1 ($08000-$0FFFF)           │
             │ • Bank 2 ($10000-$17FFF)           │
             │ • Bank 3 ($18000-$1FFFF) ← Default│
```

---

## Firmware Implementation

### Overview

The firmware provides **two simple routines** for bank control:

| Routine | Address | Function |
|---------|---------|----------|
| `SAVE_PCR` | $8529 | Save current bank selection |
| `RESTORE_PCR` | $8530 | Restore saved bank selection |

Both use **shadow RAM at $7E1C** to preserve bank settings.

### Why Shadow RAM?

VIA2 PCR is a hardware register that can be modified by external code or interrupts. If we only kept the value in VIA2, we might lose track of what bank we're in.

By saving to RAM:
- **Persistent**: Survives hardware access
- **Recoverable**: Can restore even if hardware modified
- **Safe**: Allows nested bank switches

---

## Part 1: Saving Bank Selection (SAVE_PCR)

### Purpose

Read the current ROM bank selection and store it in shadow RAM for later restoration.

### The Code

```asm
;===============================================================================
; SAVE_PCR - Save ROM Bank Selection
;===============================================================================
; Location: $8529
;
; Purpose:
;   Saves VIA2 PCR (Peripheral Control Register) to shadow RAM.
;   PCR bits CA1/CB1 control ROM banking via Flash address lines A15/A16.
;   Shadow location $7E1C preserves bank selection across operations.
;
; Inputs:
;   None
; Outputs:
;   None (PCR value stored in $7E1C)
; Modifies:
;   A, Flags
;
; Why use shadow RAM?
;   - PCR is hardware register that can be changed by external code
;   - Shadow RAM ($7E1C) is permanent, reliable storage
;   - Allows firmware to restore bank after user code runs
;
; Usage:
;   jsr     SAVE_PCR        ; Save current bank (e.g., Bank 3)
;   ; ... do something that might change banks ...
;   jsr     RESTORE_PCR     ; Return to original bank
;===============================================================================
L8529:  lda     $7FEC           ; Read VIA2 PCR ($7FEC) - current bank
        sta     $7E1C           ; Save to shadow RAM ($7E1C)
        rts                     ; Return
```

### How It Works

Step 1: Read PCR from hardware
```asm
lda     $7FEC           ; Read from VIA2 PCR
```
This loads the current bank selection (bits CA1 and CB1) into the Accumulator.

Step 2: Save to shadow RAM
```asm
sta     $7E1C           ; Store in shadow location
```
The value is stored at $7E1C where it will be preserved.

Step 3: Return
```asm
rts                     ; Return to caller
```

### Example: What Gets Saved

If the firmware is running in **Bank 3** (the default):
- PCR bits CA1=1, CB1=1 (both address lines HIGH)
- PCR contains (at least) bits set for 1,1
- Saved to $7E1C: $03 (CA1=1, CB1=1)

---

## Part 2: Restoring Bank Selection (RESTORE_PCR)

### Purpose

Restore the ROM bank to what it was before, using the saved value from shadow RAM.

### The Code

```asm
;===============================================================================
; RESTORE_PCR - Restore ROM Bank Selection
;===============================================================================
; Location: $8530
;
; Purpose:
;   Restores VIA2 PCR from shadow RAM, switching back to saved ROM bank.
;   Critical for multi-bank operations and returning to Bank 3 after
;   executing user code in Banks 0-2.
;
; Inputs:
;   None (restores from $7E1C)
; Outputs:
;   None (PCR updated in hardware)
; Modifies:
;   A, Flags
;
; Why is this needed?
;   - After executing user code, firmware must return to Bank 3
;   - If user code crash detected, firmware regains control in Bank 3
;   - Allows safe multi-bank operations (user can run code in any bank)
;
; Typical call sequence:
;   1. jsr SAVE_PCR      ; Preserve current bank (Bank 3)
;   2. [Switch to Bank 0 for user code]
;   3. [Execute user program]
;   4. jsr RESTORE_PCR   ; Back to Bank 3 - firmware regains control
;===============================================================================
L8530:  lda     $7E1C           ; Load saved PCR from shadow RAM
        sta     $7FEC           ; Write to VIA2 PCR ($7FEC) - restore bank
        rts                     ; Return
```

### How It Works

Step 1: Load from shadow RAM
```asm
lda     $7E1C           ; Load saved bank from shadow location
```
Retrieves the previously-saved bank selection.

Step 2: Write to PCR hardware
```asm
sta     $7FEC           ; Write to VIA2 PCR
```
This immediately switches the ROM bank!

Step 3: Return
```asm
rts                     ; Return to caller
```

### Example: What Gets Restored

If we previously saved Bank 3:
- Loaded from $7E1C: $03
- Write to $7FEC: Now Bank 3 is visible again at $8000-$FFFF
- Any code executing continues to see Bank 3 ROM

---

## How Banking Is Used in the Firmware

### Scenario 1: Executing User Code

```
MONITOR_LOOP (in Bank 3)
    │
    ├─► Command 5 received: "Execute user code"
    │
    └─► Jump to cmd_5 handler (commands.s)
        │
        ├─► jsr SAVE_PCR         ; Save Bank 3
        │
        ├─► [Switch to Bank 0]   ; User code in Bank 0
        │   jsr user_code        
        │
        ├─► [IRQ fires during user execution]
        │   └─► Jump to interrupt handler
        │       ├─► Detect IRQ (not BRK)
        │       └─► Send error code over USB
        │
        ├─► jsr RESTORE_PCR      ; Back to Bank 3
        │
        └─► Return to MONITOR_LOOP
            (now running Bank 3 firmware again)
```

### Scenario 2: User Code Crash

```
User code in Bank 0 (running):
    │
    └─► BRK instruction or illegal opcode
        │
        └─► CPU jumps to IRQ handler
            │
            ├─► Interrupt handler runs in Bank 3
            │   (automatically restored if reset)
            │
            └─► Reports error over USB
                Firmware regains control
```

### Code Example from commands.s

Here's how `cmd_5` (Execute User Code) uses banking:

```asm
; Simplified version - see commands.s for full code
cmd_5:
        jsr     SAVE_PCR        ; Save current bank (Bank 3)
        
        ; Load user code starting address from USB
        jsr     USB_RECEIVE_BYTE ; Get low byte of address
        sta     user_addr_low
        jsr     USB_RECEIVE_BYTE ; Get high byte
        sta     user_addr_high
        
        ; Prepare to execute user code
        ; (might be in different bank)
        
        jsr     user_code       ; Execute at specified address
        
        ; User code might have switched banks
        ; Restore to Bank 3 to regain control
        jsr     RESTORE_PCR     ; Restore Bank 3
        
        ; Now back in firmware, report status
        jsr     USB_SEND_BYTE   ; Send status code
        rts                     ; Return to monitor
```

---

## Common Banking Patterns

### Pattern 1: Save and Restore
```asm
; Execute something that might change banks
jsr     SAVE_PCR        ; Save current bank
; ... do risky operation ...
jsr     RESTORE_PCR     ; Back to original bank
```

### Pattern 2: Detecting Bank in Use
```asm
; What bank are we in?
lda     $7FEC           ; Read current PCR
and     #$03            ; Mask bits CA1/CB1
; Now A = bank number (0, 1, 2, or 3)
```

### Pattern 3: Switching Banks
```asm
; Switch to Bank 0
lda     #$00            ; Bank 0 = CA1=0, CB1=0
sta     $7FEC           ; Write to PCR

; Switch to Bank 1
lda     #$02            ; Bank 1 = CA1=0, CB1=1
sta     $7FEC

; Switch to Bank 2
lda     #$01            ; Bank 2 = CA1=1, CB1=0
sta     $7FEC

; Switch to Bank 3
lda     #$03            ; Bank 3 = CA1=1, CB1=1
sta     $7FEC
```

---

## Memory Layout: Shadow Areas

The firmware uses shadow RAM to store persistent values:

```
$7E00-$7E13  │ CPU State Save (when interrupt fires)
$7E1C        │ Shadow PCR (ROM bank selection)
$7E1D        │ Shadow DDRA (Port A direction)
$7E1E        │ Shadow DDRE (Port E direction)
$7E70-$7E73  │ Interrupt Vectors (RAM-based)
$7E80-$7EFF  │ Available for user code
```

Why shadow areas?
- **Initialization**: Reset handlers can restore known good state
- **Debugging**: Debuggers can read CPU state without modifying
- **Safety**: Multi-bank code can safely restore state

---

## Troubleshooting

### "Code not found after switching banks"
- Check: Is code actually in the bank you switched to?
- Check: Did you save/restore PCR correctly?
- Solution: Verify bank contents with debugger

### "Can't get back to firmware"
- Check: Did you call RESTORE_PCR?
- Check: Was PCR saved before switching?
- Emergency: Power cycle board (always boots to Bank 3)

### "Wrong bank after user code"
- Check: Did user code modify PCR unintentionally?
- Check: Did interrupt fire without restoring bank?
- Solution: Use SAVE_PCR/RESTORE_PCR around risky code

---

## Advanced Topics

### Multi-Bank Debugging

The debugger can:
1. Stop execution at breakpoint
2. Save current bank (SAVE_PCR)
3. Switch to Bank 3 (firmware bank)
4. Report status over USB
5. Restore original bank (RESTORE_PCR)
6. Resume execution

### ROM Programming

When programming Flash ROM:
1. Save PCR for current bank
2. Switch to target bank
3. Program sector/page
4. Restore original bank

This allows reprogramming any bank without losing track.

---

## Further Learning

- **Want hardware details?** See [ROM Banking Hardware](../hardware/rom-banking.md)
- **Want more code examples?** Look at `src/commands.s` (cmd_5 handler)
- **Want interrupt handling?** See `src/interrupts.s`
- **Want full walkthroughs?** See [Code Walkthroughs](../walkthroughs/)
