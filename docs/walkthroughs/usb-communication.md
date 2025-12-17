# Code Walkthrough: USB Communication

## Introduction

Understanding how the firmware sends and receives data over USB is **key** to understanding everything the W65C02SXB does. The monitor interface, file uploads, debugging - it all goes through USB.

But here's a surprise: the USB communication is **NOT serial/UART**! Instead, the board uses an **FT245RL USB FIFO** chip. Think of it as a simple mailbox system:

- **Sending**: Put a byte in the outbox, signal "I have mail!"
- **Receiving**: Check if there's mail, pick it up from the inbox

In this walkthrough, we'll examine the exact routines the firmware uses for USB communication.

## Prerequisites

Before diving in, make sure you understand:

- [65C02 Registers](../concepts/registers.md) - especially A and X
- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - how hardware appears as memory addresses
- [VIA Overview](../hardware/via-overview.md) - basic VIA register concepts

---

## Hardware Overview

### The FT245RL USB FIFO Chip

The FT245RL is connected to **VIA2** (base address $7FE0):

```text
                     ┌──────────────┐
   USB Cable ───────►│   FT245RL    │
      (PC)           │   USB FIFO   │
                     └──────┬───────┘
                            │
         ┌──────────────────┴──────────────────┐
         │                                      │
         ▼                                      ▼
┌─────────────────┐                  ┌─────────────────┐
│   VIA2 Port A   │                  │   VIA2 Port B   │
│     $7FE1       │                  │     $7FE0       │
│                 │                  │                 │
│   D0-D7 Data    │                  │  Control Lines  │
│   (8-bit bus)   │                  │                 │
└─────────────────┘                  └─────────────────┘
```

### VIA2 Port B Control Signals ($7FE0)

| Bit | Signal | Direction | Meaning when LOW |
|-----|--------|-----------|------------------|
| 0 | TXE# | Input | FT245 ready to accept data |
| 1 | RXF# | Input | FT245 has data available |
| 2 | WR | Output | Write strobe (pulse HIGH to send) |
| 3 | RD# | Output | Read strobe (hold LOW to read) |

The `#` symbol means "active low" - the signal is activated when it's 0, not 1.

### VIA2 Data Direction Registers

| Address | Register | Function |
|---------|----------|----------|
| $7FE2 | DDRB | Port B direction (control signals) |
| $7FE3 | DDRA | Port A direction (data bus) |

- Bit = 0 → Input
- Bit = 1 → Output

---

## The Core Routines

The firmware has two essential USB routines, located in the code around $84CB and $84F0:

| Routine | Address | Function |
|---------|---------|----------|
| USB_RECEIVE_BYTE | $84CB | Wait for and receive one byte |
| USB_SEND_BYTE | $84F0 | Send one byte |

Let's examine each in detail!

---

## USB_RECEIVE_BYTE ($84CB)

### Purpose

Wait until the FT245RL has a byte available, then read it into the Accumulator.

### The Code

```asm
;===============================================================================
; USB_RECEIVE_BYTE - Receive a byte from USB
;===============================================================================
; Location: $84CB
; 
; What does this routine do?
;   Waits for the FT245RL to indicate data is available (RXF# low),
;   then reads the byte from the data bus.
;
; Inputs:
;   None
;
; Outputs:
;   A = received byte
;
; Registers modified:
;   A (contains received byte)
;   X (used temporarily)
;===============================================================================

USB_RECEIVE_BYTE:
        lda     #$00            ; $84CB: Set Port A as input
        sta     VIA2_DDRA       ; $84CD: DDRA = $00 (all bits input)
        
@wait_rxf:
        lda     #$02            ; $84D0: Bit 1 = RXF# mask
        bit     VIA2_ORB        ; $84D2: Test RXF# status
        bne     @wait_rxf       ; $84D5: Loop while RXF# = 1 (no data)
        
        ; Data is available! Read it.
        lda     VIA2_ORB        ; $84D7: Read current Port B
        ora     #$08            ; $84D9: Set bit 3 high (RD# still high)
        tax                     ; $84DB: Save in X
        and     #$F7            ; $84DC: Clear bit 3 (RD# = LOW = active)
        sta     VIA2_ORB        ; $84DE: Assert RD# strobe
        
        nop                     ; $84E0: Short delay for data setup
        nop                     ; $84E1: (4 cycles total)
        nop                     ; $84E2:
        nop                     ; $84E3:
        
        lda     VIA2_ORA        ; $84E4: Read data byte from Port A
        stx     VIA2_ORB        ; $84E7: Deassert RD# (back high)
        rts                     ; $84E9: Return with byte in A
```

### Step-by-Step Analysis

#### Step 1: Configure Port A as Input

```asm
        lda     #$00
        sta     VIA2_DDRA       ; DDRA = $00
```

Before reading, we ensure the data bus is set as **input**. Setting all DDRA bits to 0 means all 8 data lines are inputs.

```text
VIA2_DDRA ($7FE3):
  Bit: 7 6 5 4 3 2 1 0
       0 0 0 0 0 0 0 0  = All inputs (can receive data)
```

---

#### Step 2: Wait for Data Available

```asm
@wait_rxf:
        lda     #$02            ; Bit 1 mask (RXF#)
        bit     VIA2_ORB        ; Test against Port B
        bne     @wait_rxf       ; Loop if RXF# is HIGH
```

This is a **polling loop**. The `BIT` instruction tests if bit 1 (RXF#) is set:

- If RXF# = 1 → No data available, keep waiting
- If RXF# = 0 → Data ready!

```text
          RXF# = 1                    RXF# = 0
     ┌─────────────┐             ┌─────────────┐
     │ No data yet │───loop───►  │ Data ready! │
     └─────────────┘             └──────┬──────┘
                                        │
                                        ▼
                                   Continue...
```

---

#### Step 3: Assert Read Strobe (RD#)

```asm
        lda     VIA2_ORB        ; Read current Port B state
        ora     #$08            ; Ensure bit 3 is in known state
        tax                     ; Save "RD# high" state in X
        and     #$F7            ; Clear bit 3 → RD# = LOW
        sta     VIA2_ORB        ; Assert the read strobe
```

This is careful bit manipulation to toggle only RD# while preserving other bits:

| Operation | Bit 3 | Meaning |
|-----------|-------|---------|
| `ORA #$08` | 1 | RD# HIGH (inactive) |
| `AND #$F7` | 0 | RD# LOW (active) |

The FT245 sees RD# go low and puts data on the bus.

---

#### Step 4: Wait and Read Data

```asm
        nop                     ; Short delays
        nop                     ; Total: 8 cycles = 1µs @ 8MHz
        nop
        nop
        
        lda     VIA2_ORA        ; Read the byte!
```

The `NOP` instructions give the FT245 time to put valid data on the bus. At 8MHz, each NOP takes 2 cycles = 0.25µs. Four NOPs = 1µs, which is plenty of time.

Then we simply read Port A - the data byte is now in the Accumulator!

---

#### Step 5: Deassert Read Strobe

```asm
        stx     VIA2_ORB        ; Restore RD# high
        rts                     ; Return with byte in A
```

We saved the "RD# high" state in X earlier. Now we restore it to complete the read cycle.

### Timing Diagram

```text
         ┌───────────────────────────────────────────────┐
RXF#  ───┘                                               └──── (low=data ready)

                          ┌─────────────────┐
RD#   ────────────────────┘                 └───────────────── (low=reading)

              stable      ╔═════════════════╗
DATA  ───────────────────╢     VALID DATA   ╟───────────────── 
                          ╚═════════════════╝
                                    ▲
                                    │
                              LDA VIA2_ORA
                              (read here)
```

---

## USB_SEND_BYTE ($84F0)

### What It Does

Send a byte from the Accumulator via USB.

### Implementation

```asm
;===============================================================================
; USB_SEND_BYTE - Send a byte via USB
;===============================================================================
; Location: $84F0
;
; What does this routine do?
;   Waits for the FT245RL to be ready (TXE# low), then writes the byte
;   and pulses the WR strobe.
;
; Inputs:
;   A = byte to send
;
; Outputs:
;   None (byte is sent)
;
; Registers modified:
;   X (used temporarily)
;===============================================================================

USB_SEND_BYTE:
        ldx     #$00            ; $84F0: Prepare to make Port A output
        stx     VIA2_DDRA       ; $84F2: First set as input (safe default)
        sta     VIA2_ORA        ; $84F5: Write data to Port A latch
        
@wait_txe:
        lda     #$01            ; $84F7: Bit 0 = TXE# mask
        bit     VIA2_ORB        ; $84F9: Test TXE# status
        bne     @wait_txe       ; $84FC: Loop while TXE# = 1 (not ready)
        
        ; FT245 ready! Send the data.
        lda     VIA2_ORB        ; $84FE: Read current Port B
        and     #$FB            ; $8500: Clear bit 2 (WR = 0)
        tax                     ; $8502: Save in X
        ora     #$04            ; $8503: Set bit 2 (WR = 1)
        sta     VIA2_ORB        ; $8505: WR goes HIGH
        
        lda     #$FF            ; $8507: Set Port A as output
        sta     VIA2_DDRA       ; $8509: DDRA = $FF
        
        nop                     ; $850B: Short delay
        nop                     ; $850C:
        
        stx     VIA2_ORB        ; $850D: WR goes LOW (complete pulse)
        lda     VIA2_ORA        ; $850F: Dummy read (clear latch)
        
        ldx     #$00            ; $8512: Set Port A back to input
        stx     VIA2_DDRA       ; $8514: DDRA = $00
        rts                     ; $8516: Done!
```

### Analysis

#### Step 1: Prepare Data

```asm
        ldx     #$00
        stx     VIA2_DDRA       ; Port A = input (safe)
        sta     VIA2_ORA        ; Write data to latch
```

We write the data byte to Port A's latch *before* setting it as output. This prevents glitches.

---

#### Step 2: Wait for Ready

```asm
@wait_txe:
        lda     #$01            ; Bit 0 mask (TXE#)
        bit     VIA2_ORB
        bne     @wait_txe       ; Loop if TXE# = 1
```

Similar to receive - we poll until the FT245 is ready to accept data.

---

#### Step 3: Pulse WR Strobe

```asm
        lda     VIA2_ORB        ; Get current Port B
        and     #$FB            ; WR = 0 (prepare)
        tax                     ; Save low state
        ora     #$04            ; WR = 1
        sta     VIA2_ORB        ; WR goes HIGH
        
        lda     #$FF
        sta     VIA2_DDRA       ; NOW Port A = output
        
        nop
        nop                     ; Hold time
        
        stx     VIA2_ORB        ; WR goes LOW
```

The WR signal is pulsed HIGH then LOW. The data is latched by the FT245 on the falling edge.

---

#### Step 4: Cleanup

```asm
        ldx     #$00
        stx     VIA2_DDRA       ; Port A back to input
        rts
```

After sending, Port A is returned to input mode - ready for the next receive operation.

### Send Timing Diagram

```text
              ┌─────────────────┐
TXE#  ────────┘                 └────────────────────────────── (low=ready)

                    ┌───────────────────┐
WR    ──────────────┘                   └──────────────────────
                                         ▲
                                         │
                                   FT245 latches
                                   data here

              ╔═══════════════════════════════════════════════╗
DATA  ────────╢              VALID DATA                       ╟─ 
              ╚═══════════════════════════════════════════════╝
```

---

## Putting It All Together

### Example: Sending a String

The firmware uses these routines to send text to the PC. Here's a conceptual example:

```asm
;===============================================================================
; SEND_STRING - Send a null-terminated string
;===============================================================================
; Inputs:
;   X/Y = pointer to string (low/high byte)
;
; Example usage:
;   LDX #<my_string
;   LDY #>my_string
;   JSR SEND_STRING
;===============================================================================
SEND_STRING:
        stx     $00             ; Store pointer in zero page
        sty     $01
        ldy     #$00
        
@loop:
        lda     ($00),y         ; Get next character
        beq     @done           ; If null terminator, done
        jsr     USB_SEND_BYTE   ; Send it!
        iny
        bne     @loop
        
@done:
        rts
```

### Example: Command Response Loop

The monitor uses a simple loop to receive commands:

```asm
;===============================================================================
; Main command loop concept
;===============================================================================
COMMAND_LOOP:
        jsr     USB_RECEIVE_BYTE    ; Wait for command byte
        ; A now contains the command
        
        cmp     #$55                ; Check for sync byte?
        bne     COMMAND_LOOP        ; If not, keep waiting
        
        jsr     USB_RECEIVE_BYTE    ; Get command code
        ; ... process command ...
        
        jmp     COMMAND_LOOP        ; Repeat forever
```

---

## Common Patterns in the Firmware

### Pattern 1: Echo Received Byte

```asm
        jsr     USB_RECEIVE_BYTE    ; Get byte
        jsr     USB_SEND_BYTE       ; Echo it back
```

### Pattern 2: Send Fixed Response

```asm
        lda     #$CC                ; Response code
        jsr     USB_SEND_BYTE
```

### Pattern 3: Multi-Byte Transfer

```asm
        ldx     #$00                ; Counter
@loop:
        jsr     USB_RECEIVE_BYTE    ; Get byte
        sta     buffer,x            ; Store it
        inx
        cpx     #$10                ; 16 bytes?
        bne     @loop
```

---

## Summary

| Routine | Address | Direction | Waits For |
|---------|---------|-----------|-----------|
| USB_RECEIVE_BYTE | $84CB | PC → Board | RXF# low |
| USB_SEND_BYTE | $84F0 | Board → PC | TXE# low |

### Key Points

1. **It's NOT serial!** - No baud rate, no UART, just a parallel data bus
2. **Always poll first** - Check TXE#/RXF# before transferring
3. **Bit manipulation** - Use AND/ORA to toggle individual control bits
4. **Direction control** - DDRA switches Port A between input and output
5. **Timing matters** - NOP delays ensure the FT245 can keep up

---

## Next Steps

- Study the [USB FIFO Protocol](../hardware/usb-fifo.md) for more hardware details
- Explore [Monitor Commands](../architecture/monitor-commands.md) to see how these routines are used
- Read about [ROM Banking](../hardware/rom-banking.md) - also controlled via VIA2!

---

## Hands-on Exercise

Look at the firmware code and find:

1. How many times is `USB_SEND_BYTE` ($84F0) called in the firmware?
2. What is the first byte sent after reset?
3. Can you find a routine that sends multiple bytes in a row?

*Hint: Search for `20 F0 84` in the code_bytes.s - that's `JSR $84F0`!*
