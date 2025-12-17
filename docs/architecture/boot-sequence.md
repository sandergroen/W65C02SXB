# Boot Sequence

## Introduction

What happens in the first few milliseconds after you power on your W65C02SXB? How does the CPU know where to start? What gets initialized and in what order?

Understanding the boot sequence gives you insight into:

- How 6502-family processors start up
- The relationship between hardware and software initialization
- Why certain things must happen before others
- How to write your own startup code

This document traces every step from "power applied" to "ready for commands."

## Prerequisites

Before reading this, you should understand:

- [Memory Map](memory-map.md) - where things live in memory
- [65C02 Registers](../concepts/registers.md) - CPU basics

For detailed analysis of individual routines, see:

- [Reset Handler Walkthrough](../walkthroughs/reset-handler.md)
- [CPU State Save Walkthrough](../walkthroughs/cpu-state-save.md)

---

## Boot Sequence Overview

Here's the complete journey from power-on to command prompt:

```text
 ┌─────────────────────────────────────────────────────────────────────────┐
 │                        W65C02SXB BOOT SEQUENCE                          │
 └─────────────────────────────────────────────────────────────────────────┘

 HARDWARE PHASE (automatic)
 ══════════════════════════════════════════════════════════════════════════
    Power On
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  1. RESET signal held low during power stabilization                    │
 │  2. Clock starts oscillating (8 MHz)                                    │
 │  3. RESET released → CPU begins startup sequence                        │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  CPU INTERNAL RESET SEQUENCE (6-7 clock cycles)                         │
 │  • Interrupt disable flag (I) set to 1                                  │
 │  • Read vector at $FFFC-$FFFD → get $8115                               │
 │  • Load $8115 into Program Counter                                      │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 SOFTWARE PHASE (firmware code)
 ══════════════════════════════════════════════════════════════════════════
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  RESET_HANDLER ($8115)                                    ~3 cycles     │
 │  • JSR SAVE_CPU_STATE                                                   │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  SAVE_CPU_STATE ($811B)                                  ~200 cycles    │
 │  • Save A, X, Y, SP, P to RAM ($7E00-$7E0C)                             │
 │  • Disable interrupts (SEI)                                             │
 │  • Clear decimal mode (CLD)                                             │
 │  • Detect CPU type (NMOS vs CMOS)                                       │
 │  • Store result in $7E10                                                │
 │  • Initialize indirect interrupt vectors ($7E70-$7E73)                  │
 │  • JSR $8476 (hardware init)                                            │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  HARDWARE_INIT ($8476)                                   ~100 cycles    │
 │  • Configure VIA2 for USB FIFO communication                            │
 │  • Set Port B direction (control signals)                               │
 │  • Set Port A as input (data bus)                                       │
 │  • Configure PCR for ROM bank 3                                         │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  MAIN_INIT ($81A9)                                                      │
 │  • Copy zero page $00-$04 to $7E14-$7E18                                │
 │  • Enter command wait loop                                              │
 └─────────────────────────────────────────────────────────────────────────┘
       │
       ▼
 ┌─────────────────────────────────────────────────────────────────────────┐
 │  COMMAND_LOOP ($81B3)                                    (forever)      │
 │  • Wait for USB sync bytes ($55, $AA)                                   │
 │  • Send acknowledgment ($CC)                                            │
 │  • Read command number (0-9)                                            │
 │  • Execute command handler                                              │
 │  • Loop back to wait for next sync                                      │
 └─────────────────────────────────────────────────────────────────────────┘
```

---

## Phase 1: Hardware Reset

### What Happens at Power-On

When you apply power to the W65C02SXB:

1. **Power supply stabilizes** - Capacitors charge, voltages settle
2. **Reset circuit activates** - RESET pin held LOW
3. **Clock starts** - 8 MHz oscillator begins running
4. **Reset releases** - After ~100ms, RESET goes HIGH

```text
         Power Applied
              │
    Voltage   │    ┌─────────────────────────────
              │   ╱
              │  ╱
              │ ╱
              │╱
    ──────────┴─────────────────────────────────── Time
              
              │
    RESET#    │    ┌────────────────────────────
              │    │
    ──────────┴────┘
              │
              │◄──►│
              ~100ms (power-on delay)
```

### CPU Internal Reset Sequence

When RESET goes high, the 65C02 performs an internal sequence:

| Cycle | What Happens |
|-------|--------------|
| 1-2 | Internal initialization |
| 3-4 | Read reset vector low byte from $FFFC |
| 5-6 | Read reset vector high byte from $FFFD |
| 7 | Begin execution at vector address |

The CPU also:

- Sets the **Interrupt Disable flag** (I = 1)
- Does NOT initialize A, X, Y, or SP (they contain random values!)
- Does NOT clear decimal mode (could be set from previous state)

```text
CPU State Immediately After Reset:
┌────────────────────────────────────┐
│  A  = ?? (random/undefined)        │
│  X  = ?? (random/undefined)        │
│  Y  = ?? (random/undefined)        │
│  SP = ?? (random/undefined)        │
│  P  = ??1??1?? (I=1, rest unknown) │
│  PC = $8115 (from reset vector)    │
└────────────────────────────────────┘
```

**Important:** The hardware does NOT initialize the stack pointer! The firmware must do this.

---

## Phase 2: RESET_HANDLER ($8115)

### Source Location

📁 [src/main.s](../../src/main.s) - `RESET_HANDLER`

### The Code

```asm
RESET_HANDLER:
        jsr     SAVE_CPU_STATE          ; $8115: Initialize system
        jmp     $81A9                   ; $8118: Enter main loop
```

### What It Does

Just two instructions! But `SAVE_CPU_STATE` does all the heavy lifting.

| Instruction | Purpose |
|-------------|---------|
| `JSR SAVE_CPU_STATE` | Initialize CPU state, detect features, set up hardware |
| `JMP $81A9` | Enter main command loop (never returns) |

---

## Phase 3: SAVE_CPU_STATE ($811B)

### Source File

📁 [src/main.s](../../src/main.s) - `SAVE_CPU_STATE`

### Purpose

This routine is the heart of the boot process. It:

1. **Saves CPU registers** to RAM for debugging
2. **Clears decimal mode** for safe arithmetic
3. **Detects CPU type** (NMOS 6502 vs CMOS 65C02)
4. **Sets up interrupt vectors** in RAM
5. **Initializes hardware** via subroutine call

### Register Save Area

All registers are saved to RAM at $7E00:

```text
$7E00  ┌──────────────────────────────────────────┐
       │ A register                               │
$7E02  ├──────────────────────────────────────────┤
       │ X register                               │
$7E04  ├──────────────────────────────────────────┤
       │ Y register                               │
$7E0A  ├──────────────────────────────────────────┤
       │ Stack Pointer (adjusted)                 │
$7E0B  ├──────────────────────────────────────────┤
       │ Entry flag (1=reset, 0=BRK)              │
$7E0C  ├──────────────────────────────────────────┤
       │ Processor Status (P)                     │
$7E10  ├──────────────────────────────────────────┤
       │ CPU type (0=NMOS, 1=CMOS)                │
       └──────────────────────────────────────────┘
```

### CPU Detection

The firmware detects whether it's running on NMOS 6502 or CMOS 65C02 using the `WAI` instruction (opcode $FB):

```asm
        sec                     ; Set carry
        .byte   $FB             ; WAI on 65C02, undefined on NMOS
        clc                     ; Clear carry
        .byte   $FB             ; WAI again
        
        ldx     #$00            ; Assume NMOS
        bcc     @detected       ; If carry clear, NMOS
        inx                     ; Else CMOS, X=1
```

Result stored at $7E10:

| Value | CPU Type |
|-------|----------|
| $00 | NMOS 6502 |
| $01 | CMOS 65C02/65C02S |

### Indirect Interrupt Vectors

The firmware sets up RAM-based interrupt vectors:

```text
$7E70-$7E71: IRQ vector → $8404
$7E72-$7E73: NMI vector → $841E
```

This allows changing handlers at runtime:

```asm
; ROM interrupt handlers use indirect jumps:
IRQ_HANDLER:
        jmp     ($7E70)         ; Jump via RAM vector
        
NMI_HANDLER:
        jmp     ($7E72)         ; Jump via RAM vector
```

For the complete walkthrough, see [CPU State Save](../walkthroughs/cpu-state-save.md).

---

## Phase 4: Hardware Initialization ($8476)

### What Gets Configured

The hardware init routine sets up VIA2 for USB communication:

```asm
; Hardware initialization at $8476
; Configure VIA2 for FT245RL USB FIFO

        lda     #$00
        sta     VIA2_ACR        ; $7FEB: Auxiliary control = 0
        
        lda     #$00
        sta     VIA2_PCR        ; $7FEC: Peripheral control
        sta     $7E1C           ; Save PCR value
        
        lda     #$18            ; Bits 3,4 = outputs (WR, RD#)
        sta     VIA2_ORB        ; $7FE0: Initial port B value
        
        lda     #$1C            ; Bits 2,3,4 = outputs
        sta     VIA2_DDRB       ; $7FE2: Port B direction
        sta     $7E1D           ; Save DDRB value
        
        lda     #$00
        sta     VIA2_DDRA       ; $7FE3: Port A = all inputs
        sta     $7E1E           ; Save DDRA value
```

### VIA2 Configuration Summary

| Register | Value | Meaning |
|----------|-------|---------|
| ACR ($7FEB) | $00 | No latching, no shift register |
| PCR ($7FEC) | $00 | Default edge detection (Bank 3) |
| ORB ($7FE0) | $18 | RD#=1, WR=0 (idle state) |
| DDRB ($7FE2) | $1C | Bits 2,3,4 = output |
| DDRA ($7FE3) | $00 | All inputs (USB data bus) |

### Port B Pin Assignment

```text
VIA2 Port B ($7FE0):
Bit 7 6 5 4 3 2 1 0
    │ │ │ │ │ │ │ │
    │ │ │ │ │ │ │ └── TXE# (input) - FT245 transmit buffer empty
    │ │ │ │ │ │ └──── RXF# (input) - FT245 receive buffer full
    │ │ │ │ │ └────── WR   (output) - Write strobe
    │ │ │ │ └──────── RD#  (output) - Read strobe
    │ │ │ └────────── (output, unused)
    │ │ └──────────── (input)
    │ └────────────── (input)
    └──────────────── (input)
```

---

## Phase 5: Main Loop Entry ($81A9)

### Zero Page Preservation

First, the firmware copies zero page locations $00-$04 to RAM:

```asm
$81A9:  ldx     #$04            ; Copy 5 bytes
$81AB:  lda     $00,x           ; Read from zero page
$81AD:  sta     $7E14,x         ; Store to save area
$81B0:  dex
$81B1:  bpl     $81AB           ; Loop until done
```

This preserves any values that might have been in zero page before reset (useful for debugging).

### Command Loop

The main loop waits for commands from the USB host:

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         COMMAND LOOP                                 │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────┐    $55?     ┌─────────────┐    $AA?                 │
│  │ Wait for    │───────────► │ Wait for    │───────────►             │
│  │ first sync  │     No      │ second sync │     No                  │
│  └─────────────┘◄────────────└─────────────┘◄────┐                   │
│        │                           │             │                   │
│        │ Yes                       │ Yes         │                   │
│        ▼                           ▼             │                   │
│  ┌─────────────┐             ┌─────────────┐     │                   │
│  │  Continue   │             │  Send $CC   │─────┘                   │
│  └─────────────┘             │  (ack)      │                         │
│                              └──────┬──────┘                         │
│                                     │                                │
│                                     ▼                                │
│                              ┌─────────────┐                         │
│                              │ Read cmd    │                         │
│                              │ number 0-9  │                         │
│                              └──────┬──────┘                         │
│                                     │                                │
│                                     ▼                                │
│                              ┌─────────────┐                         │
│                              │  Execute    │                         │
│                              │  command    │────────────────┐        │
│                              │  handler    │                │        │
│                              └─────────────┘                │        │
│                                                             │        │
│                              ┌───────────────────────────────        │
│                              │                                       │
│                              ▼                                       │
│                         Loop back to wait                            │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

### Sync Protocol

The sync bytes `$55` and `$AA` serve multiple purposes:

| Byte | Binary | Purpose |
|------|--------|---------|
| $55 | 01010101 | Alternating bits - tests all data lines |
| $AA | 10101010 | Inverse pattern - confirms clean channel |
| $CC | 11001100 | Acknowledgment from board |

---

## Phase 6: Ready for Commands

After the boot sequence completes, the board is ready to receive commands:

| Command | Handler | Function |
|---------|---------|----------|
| 0 | $81F4 | Get version/info |
| 1 | $81F9 | Write memory |
| 2 | $822C | Read memory |
| 3 | $82AE | Execute code |
| 4 | $8306 | Flash erase |
| 5 | $8398 | Flash program |
| 6 | $83CB | (Reserved) |
| 7 | $83CB | (Reserved) |
| 8 | $83DE | Get status |
| 9 | $83EF | Set ROM bank |

---

## Timeline Summary

Here's an approximate timeline of the boot sequence:

| Time | Phase | What Happens |
|------|-------|--------------|
| 0 ms | Power On | Voltage rising |
| 0-100 ms | Reset | RESET held low, clock starting |
| ~100 ms | Vector Fetch | CPU reads $FFFC-$FFFD |
| ~100.001 ms | RESET_HANDLER | JSR SAVE_CPU_STATE |
| ~100.05 ms | CPU State Save | Save registers, detect CPU |
| ~100.1 ms | Hardware Init | Configure VIA2 |
| ~100.15 ms | Main Loop | Waiting for sync bytes |

Total boot time: approximately **100-150 milliseconds** (dominated by power-on reset delay).

---

## Memory State After Boot

```text
RAM AFTER BOOT SEQUENCE:

$0000-$00FF  Zero Page
             └── $00-$04 preserved, rest available

$0100-$01FF  Stack
             └── SP initialized, ready for use

$7E00-$7E0C  CPU State Save Area
             └── Registers at time of reset

$7E10        CPU Type Flag
             └── $00=NMOS, $01=CMOS

$7E14-$7E18  Saved Zero Page
             └── Copy of $00-$04

$7E1C-$7E1E  VIA2 Shadow Registers
             └── PCR, DDRB, DDRA copies

$7E70-$7E73  Interrupt Vectors
             └── IRQ→$8404, NMI→$841E

$7F80-$7FEF  I/O Chips (memory-mapped)
             └── VIA2 configured for USB

$8000-$FFFF  ROM (Bank 3)
             └── Firmware executing
```

---

## Common Boot Problems

### Board Doesn't Start

| Symptom | Likely Cause | Solution |
|---------|--------------|----------|
| No LEDs | Power issue | Check USB connection |
| Both bank LEDs on | Stuck in Bank 0 | Check VIA2 PCR |
| No USB response | FT245 not ready | Wait longer, check drivers |

### Corrupt State

| Symptom | Likely Cause | Solution |
|---------|--------------|----------|
| Random crashes | Stack not initialized | Check SAVE_CPU_STATE |
| Math errors | Decimal mode set | Ensure CLD executed |
| Wrong bank | PCR misconfigured | Verify $7FEC = $00 |

---

## Summary

| Phase | Location | Key Actions |
|-------|----------|-------------|
| 1. Hardware Reset | - | Power stable, clock running |
| 2. Vector Fetch | $FFFC-$FFFD | CPU reads $8115 |
| 3. RESET_HANDLER | $8115 | JSR SAVE_CPU_STATE |
| 4. SAVE_CPU_STATE | $811B | Save state, detect CPU, init vectors |
| 5. Hardware Init | $8476 | Configure VIA2 for USB |
| 6. Main Init | $81A9 | Save zero page, enter loop |
| 7. Command Loop | $81B3 | Wait for $55/$AA, process commands |

### Key Takeaways

1. **Hardware doesn't initialize everything** - SP, decimal mode need software setup
2. **Reset vector is the entry point** - CPU reads $FFFC-$FFFD automatically
3. **Boot is fast** - Most time is power-on delay, not code execution
4. **Indirect vectors provide flexibility** - IRQ/NMI handlers can be changed
5. **Sync protocol ensures clean start** - $55/$AA before any commands

---

## Next Steps

- Deep dive into [Reset Handler](../walkthroughs/reset-handler.md)
- Explore [CPU State Save](../walkthroughs/cpu-state-save.md)
- Learn about [USB Communication](../walkthroughs/usb-communication.md)
- Understand the [Memory Map](memory-map.md)

---

## Hands-on Exercise

If you have a W65C02SXB board:

1. **Observe the boot** - Watch the bank LEDs when you connect USB
2. **Check timing** - How long until the board responds to commands?
3. **Try a reset** - Does the board restart cleanly?

Without hardware:

1. **Trace the code** - Follow the boot sequence in `src/main.s`
2. **Calculate cycles** - How many clock cycles does boot take?
3. **Find the vectors** - Locate the vector table in the source

---

**Answer to cycle calculation:**

The software portion of boot (after reset vector fetch) takes approximately:

- RESET_HANDLER: ~10 cycles
- SAVE_CPU_STATE: ~200 cycles
- Hardware Init: ~100 cycles
- Main Init: ~50 cycles

Total: ~360 cycles = **45 microseconds at 8 MHz**

The hardware reset delay (~100ms) dominates boot time by a factor of over 2000x!
