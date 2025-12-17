# W65C51 ACIA Overview

## Introduction

The **W65C51 ACIA** (Asynchronous Communications Interface Adapter) provides
serial communication for the W65C02SXB. While the board primarily uses USB
through the FT245RL chip, the ACIA enables classic RS-232 serial communication.

Think of the ACIA as a translator: it converts the CPU's parallel data bus
into serial data that can travel over a single wire, and vice versa.

```text
┌──────────────────────────────────────────────────────────────┐
│                  ACIA Serial Communication                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   CPU                    ACIA                    Serial      │
│   ┌───┐                 ┌─────┐                  Device      │
│   │   │  8-bit parallel │     │  1-bit serial   ┌───┐        │
│   │   │◄───────────────►│     │◄───────────────►│   │        │
│   │   │                 │     │                 │   │        │
│   └───┘                 └─────┘                 └───┘        │
│                                                              │
│   Data:  $55 = 01010101                                      │
│                                                              │
│   Serial: ─┐ ┌─┐ ┌─┐ ┌─┐ ┌───  (one bit at a time)           │
│            └─┘ └─┘ └─┘ └─┘                                   │
│            S 1 0 1 0 1 0 1 0 P  (Start, data, Parity, Stop)  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

On the W65C02SXB, **ACIA1** is located at address **$7F80-$7F8F**.

**Note:** The ACIA is optional on the W65C02SXB. The board's primary
communication is via USB (FT245RL through VIA2). The ACIA provides an
alternative serial interface.

---

## Prerequisites

Before reading this guide, you should understand:

- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as addresses
- [Interrupts](../concepts/interrupts.md) - IRQ handling
- Basic understanding of serial communication concepts

---

## Serial Communication Basics

Before diving into the ACIA, let's understand serial communication:

### Key Concepts

| Term | Description |
|------|-------------|
| **Baud Rate** | Speed in bits per second (e.g., 9600, 19200, 115200) |
| **Data Bits** | Bits per character (typically 7 or 8) |
| **Parity** | Error checking bit (None, Even, Odd) |
| **Stop Bits** | End-of-character marker (1 or 2) |

A common configuration is **8N1**: 8 data bits, No parity, 1 stop bit.

### Serial Frame Format

```text
┌──────────────────────────────────────────────────────────────┐
│                  Serial Frame (8N1)                          │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Idle ──────┐                           ┌────────── Idle    │
│              │                           │                   │
│              ▼                           ▼                   │
│   ───────────┬─┬─┬─┬─┬─┬─┬─┬─┬─┬─────────────────            │
│              │S│0│1│2│3│4│5│6│7│P│                           │
│              │t│ │ │ │ │ │ │ │ │t│                           │
│              │a│ Data Bits    │o│                            │
│              │r│ (LSB first)  │p│                            │
│              │t│              │ │                            │
│              └─┴─┴─┴─┴─┴─┴─┴─┴─┴─┘                           │
│                                                              │
│   Start bit: Always 0 (LOW)                                  │
│   Data bits: 5, 6, 7, or 8 bits                              │
│   Parity:    Optional error check                            │
│   Stop bits: 1 or 2, always 1 (HIGH)                         │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## ACIA Register Map

The ACIA has just 4 registers:

| Address | Register | Read Function   | Write Function   |
|---------|----------|-----------------|------------------|
| $7F80   | DATA     | Receive Data    | Transmit Data    |
| $7F81   | SR       | Status Register | Reset ACIA       |
| $7F82   | CMD      | —               | Command Register |
| $7F83   | CR       | —               | Control Register |

### Address Definitions

```asm
; From w65c02sxb.inc
ACIA1           = $7F80
ACIA1_DATA      = ACIA1 + 0     ; $7F80 - Data register
ACIA1_SR        = ACIA1 + 1     ; $7F81 - Status register
ACIA1_CMD       = ACIA1 + 2     ; $7F82 - Command register
ACIA1_CR        = ACIA1 + 3     ; $7F83 - Control register
```

---

## Status Register ($7F81)

The Status Register tells you what's happening with the ACIA:

```text
┌──────────────────────────────────────────────────────────────┐
│              Status Register (Read: $7F81)                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit:    7     6     5     4     3     2     1     0        │
│         ┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐    │
│         │ IRQ │ DSR │ DCD │TDRE │RDRF │OVRN │ FE  │ PE  │    │
│         └─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘    │
│                                                              │
│   Bit 7 (IRQ):  Interrupt occurred                           │
│   Bit 6 (DSR):  Data Set Ready (0 = ready, active low)       │
│   Bit 5 (DCD):  Data Carrier Detect (0 = detected)           │
│   Bit 4 (TDRE): Transmit Data Register Empty (1 = ready)     │
│   Bit 3 (RDRF): Receive Data Register Full (1 = data ready)  │
│   Bit 2 (OVRN): Overrun error (data lost)                    │
│   Bit 1 (FE):   Framing error (wrong stop bit)               │
│   Bit 0 (PE):   Parity error                                 │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Key Status Bits

**TDRE (bit 4)** - Check before transmitting:

```asm
wait_to_send:
        LDA ACIA1_SR            ; Read status
        AND #%00010000          ; Check TDRE (bit 4)
        BEQ wait_to_send        ; Loop if not ready
        ; Ready to send!
```

**RDRF (bit 3)** - Check for received data:

```asm
wait_for_data:
        LDA ACIA1_SR            ; Read status
        AND #%00001000          ; Check RDRF (bit 3)
        BEQ wait_for_data       ; Loop if no data
        LDA ACIA1_DATA          ; Read the received byte
```

---

## Command Register ($7F82)

The Command Register controls transmitter/receiver operation:

```text
┌──────────────────────────────────────────────────────────────┐
│              Command Register (Write: $7F82)                 │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit:    7     6     5     4     3     2     1     0        │
│         ┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐    │
│         │PMC1 │PMC0 │ PME │ REM │TIC1 │TIC0 │ IRD │ DTR │    │
│         └─────┴─────┴─────┴─────┴─────┴─────┴─────┴─────┘    │
│                                                              │
│   Bits 7-6 (PMC): Parity Mode Control                        │
│     00 = Odd parity                                          │
│     01 = Even parity                                         │
│     10 = Mark parity (always 1)                              │
│     11 = Space parity (always 0)                             │
│                                                              │
│   Bit 5 (PME): Parity Mode Enable (1 = parity enabled)       │
│                                                              │
│   Bit 4 (REM): Receiver Echo Mode (1 = echo received data)   │
│                                                              │
│   Bits 3-2 (TIC): Transmitter Interrupt Control              │
│     00 = Interrupt disabled, RTS high                        │
│     01 = Interrupt enabled, RTS low                          │
│     10 = Interrupt disabled, RTS low                         │
│     11 = Interrupt disabled, RTS low, send BREAK             │
│                                                              │
│   Bit 1 (IRD): Interrupt Request Disable (1 = disable RX IRQ)│
│                                                              │
│   Bit 0 (DTR): Data Terminal Ready (1 = ready)               │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Common Command Settings

| Setting | Value | Description |
|---------|-------|-------------|
| 8N1, no IRQ | $00 | Basic operation, no interrupts |
| 8N1, RX IRQ | $09 | Receive interrupt enabled, DTR active |
| 8N1, TX IRQ | $05 | Transmit interrupt enabled, DTR active |

---

## Control Register ($7F83)

The Control Register sets baud rate and data format:

```text
┌──────────────────────────────────────────────────────────────┐
│              Control Register (Write: $7F83)                 │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit:    7     6     5     4     3     2     1     0        │
│         ┌─────┬─────┬─────┬─────┬─────────────────────┐      │
│         │ SBN │ WL1 │ WL0 │ RCS │    Baud Rate Select │      │
│         └─────┴─────┴─────┴─────┴─────────────────────┘      │
│                                                              │
│   Bit 7 (SBN): Stop Bit Number                               │
│     0 = 1 stop bit                                           │
│     1 = 2 stop bits (or 1.5 with 5-bit words)                │
│                                                              │
│   Bits 6-5 (WL): Word Length                                 │
│     00 = 8 data bits                                         │
│     01 = 7 data bits                                         │
│     10 = 6 data bits                                         │
│     11 = 5 data bits                                         │
│                                                              │
│   Bit 4 (RCS): Receiver Clock Source                         │
│     0 = External clock                                       │
│     1 = Internal baud rate generator                         │
│                                                              │
│   Bits 3-0: Baud Rate Select (when RCS = 1)                  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Baud Rate Selection

With a 1.8432 MHz crystal (common for ACIA):

| Bits 3-0 | Baud Rate |
|----------|-----------|
| 0000 | 16× external clock |
| 0001 | 50 |
| 0010 | 75 |
| 0011 | 109.92 |
| 0100 | 134.58 |
| 0101 | 150 |
| 0110 | 300 |
| 0111 | 600 |
| 1000 | 1200 |
| 1001 | 1800 |
| 1010 | 2400 |
| 1011 | 3600 |
| 1100 | 4800 |
| 1101 | 7200 |
| 1110 | 9600 |
| 1111 | 19200 |

**Note:** Actual baud rates depend on the crystal frequency. The W65C02SXB
uses an 8 MHz oscillator for the CPU; the ACIA may need a separate crystal.

---

## ACIA Initialization

Here's how to initialize the ACIA for 9600 baud, 8N1:

```asm
;===============================================================================
; ACIA_INIT - Initialize ACIA for 9600 baud, 8N1
;===============================================================================
; Outputs:
;   ACIA configured and ready for communication
;===============================================================================

ACIA_INIT:
        ; Reset the ACIA by writing to Status Register
        LDA #$00
        STA ACIA1_SR            ; Any write resets the ACIA

        ; Configure Control Register:
        ; Bit 7: 0 = 1 stop bit
        ; Bits 6-5: 00 = 8 data bits
        ; Bit 4: 1 = internal baud rate
        ; Bits 3-0: 1110 = 9600 baud
        LDA #%00011110          ; 8N1, 9600 baud
        STA ACIA1_CR

        ; Configure Command Register:
        ; Bits 7-6: 00 = odd parity (ignored, parity disabled)
        ; Bit 5: 0 = parity disabled
        ; Bit 4: 0 = no echo
        ; Bits 3-2: 00 = TX interrupt disabled, RTS high
        ; Bit 1: 1 = RX interrupt disabled
        ; Bit 0: 1 = DTR active (ready)
        LDA #%00001011          ; No parity, no IRQ, DTR active
        STA ACIA1_CMD

        RTS
```

---

## Transmitting Data

### Polling Method

Wait for the transmitter to be ready, then send:

```asm
;===============================================================================
; ACIA_SEND_BYTE - Send a byte via ACIA (polling)
;===============================================================================
; Inputs:
;   A = Byte to send
; Outputs:
;   Byte transmitted
; Modifies:
;   Flags
;===============================================================================

ACIA_SEND_BYTE:
        PHA                     ; Save byte to send

@wait_ready:
        LDA ACIA1_SR            ; Read status
        AND #%00010000          ; Check TDRE (bit 4)
        BEQ @wait_ready         ; Loop until ready

        PLA                     ; Restore byte
        STA ACIA1_DATA          ; Send it!
        RTS
```

### Sending a String

```asm
;===============================================================================
; ACIA_SEND_STRING - Send null-terminated string
;===============================================================================
; Inputs:
;   X/Y = Pointer to string (low/high)
;===============================================================================

ACIA_SEND_STRING:
        STX $10                 ; Store pointer low
        STY $11                 ; Store pointer high
        LDY #$00

@loop:
        LDA ($10),Y             ; Get character
        BEQ @done               ; Null terminator = done
        JSR ACIA_SEND_BYTE      ; Send character
        INY
        BNE @loop               ; Continue (up to 256 chars)

@done:
        RTS
```

---

## Receiving Data

### Polling for Received Data

Wait for data to arrive, then read it:

```asm
;===============================================================================
; ACIA_RECEIVE_BYTE - Receive a byte via ACIA (polling)
;===============================================================================
; Outputs:
;   A = Received byte
;   Carry = 0 if success, 1 if error
;===============================================================================

ACIA_RECEIVE_BYTE:
@wait_data:
        LDA ACIA1_SR            ; Read status
        AND #%00001000          ; Check RDRF (bit 3)
        BEQ @wait_data          ; Loop until data available

        ; Check for errors
        LDA ACIA1_SR
        AND #%00000111          ; Error bits (PE, FE, OVRN)
        BNE @error

        LDA ACIA1_DATA          ; Read received byte
        CLC                     ; Clear carry = success
        RTS

@error:
        LDA ACIA1_DATA          ; Read (and discard) bad data
        SEC                     ; Set carry = error
        RTS
```

### Non-Blocking Receive

Check if data is available without waiting:

```asm
;===============================================================================
; ACIA_DATA_AVAILABLE - Check if data is available
;===============================================================================
; Outputs:
;   Z flag: 0 = data available, 1 = no data
;===============================================================================

ACIA_DATA_AVAILABLE:
        LDA ACIA1_SR
        AND #%00001000          ; RDRF bit
        RTS                     ; Z=0 if data available
```

---

## Interrupt-Driven Communication

For more efficient operation, use interrupts:

### Enable Receive Interrupts

```asm
;===============================================================================
; Enable ACIA Receive Interrupt
;===============================================================================

ACIA_ENABLE_RX_IRQ:
        LDA ACIA1_CMD
        AND #%11111101          ; Clear IRD (bit 1) to enable RX IRQ
        ORA #%00000001          ; Set DTR
        STA ACIA1_CMD
        RTS
```

### Interrupt Handler

```asm
;===============================================================================
; ACIA Interrupt Handler
;===============================================================================

ACIA_IRQ_HANDLER:
        ; Check if ACIA caused the interrupt
        LDA ACIA1_SR
        BPL @not_acia           ; Bit 7 = 0 means not ACIA

        ; Check for receive data
        AND #%00001000          ; RDRF bit
        BEQ @check_tx

        ; Receive interrupt
        LDA ACIA1_DATA          ; Read data (clears interrupt)
        JSR STORE_IN_BUFFER     ; Store in receive buffer
        JMP @done

@check_tx:
        ; Transmit interrupt
        JSR GET_FROM_BUFFER     ; Get next byte to send
        BCS @no_more_data       ; Carry set = buffer empty
        STA ACIA1_DATA          ; Send next byte
        JMP @done

@no_more_data:
        ; Disable TX interrupt when buffer empty
        LDA ACIA1_CMD
        AND #%11110011          ; Clear TIC bits
        STA ACIA1_CMD

@done:
@not_acia:
        RTS
```

---

## Error Handling

The ACIA detects three types of errors:

### Parity Error (PE - Bit 0)

The received parity bit doesn't match the expected value.

```asm
        LDA ACIA1_SR
        AND #%00000001          ; Check PE
        BNE parity_error
```

### Framing Error (FE - Bit 1)

The stop bit wasn't detected at the expected time.

```asm
        LDA ACIA1_SR
        AND #%00000010          ; Check FE
        BNE framing_error
```

### Overrun Error (OVRN - Bit 2)

New data arrived before the previous byte was read.

```asm
        LDA ACIA1_SR
        AND #%00000100          ; Check OVRN
        BNE overrun_error
```

### Comprehensive Error Check

```asm
;===============================================================================
; ACIA_CHECK_ERRORS - Check for receive errors
;===============================================================================
; Outputs:
;   A = Error code (0 = no error)
;   Z flag: 1 = no error
;===============================================================================

ACIA_CHECK_ERRORS:
        LDA ACIA1_SR
        AND #%00000111          ; Mask error bits
        RTS                     ; Z=1 if no errors
```

---

## Complete Example: Echo Program

This program echoes everything received back to the sender:

```asm
;===============================================================================
; ACIA Echo Program
;===============================================================================
; Receives characters and sends them back
;===============================================================================

        .segment "CODE"

MAIN:
        JSR ACIA_INIT           ; Initialize ACIA

        ; Send greeting
        LDX #<greeting
        LDY #>greeting
        JSR ACIA_SEND_STRING

@echo_loop:
        JSR ACIA_RECEIVE_BYTE   ; Wait for character
        BCS @echo_loop          ; Ignore errors

        PHA                     ; Save received char
        JSR ACIA_SEND_BYTE      ; Echo it back
        PLA

        CMP #$0D                ; Carriage return?
        BNE @echo_loop

        ; Send newline after CR
        LDA #$0A
        JSR ACIA_SEND_BYTE
        JMP @echo_loop

greeting:
        .byte "ACIA Echo Test", $0D, $0A, $00
```

---

## ACIA on the W65C02SXB

Important notes about the ACIA on the W65C02SXB:

```text
┌─────────────────────────────────────────────────────────────┐
│              ACIA1 on W65C02SXB                              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Base Address: $7F80                                        │
│                                                              │
│   ⚠️  IMPORTANT NOTES:                                       │
│                                                              │
│   1. The ACIA is OPTIONAL on the W65C02SXB                   │
│      - Primary communication is via USB (FT245RL)            │
│      - ACIA provides alternative serial interface            │
│                                                              │
│   2. Hardware requirements:                                  │
│      - RS-232 level converter may be needed                  │
│      - Check your board configuration                        │
│                                                              │
│   3. The WDC firmware does NOT use the ACIA                  │
│      - It communicates via USB through VIA2                  │
│      - ACIA is available for your own projects               │
│                                                              │
│   4. W65C51N has a known transmit bug:                       │
│      - TDRE flag may not work correctly                      │
│      - Use timing delays or workarounds                      │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### W65C51N Transmit Bug Workaround

The W65C51N has a known issue where TDRE may not accurately reflect the
transmitter status. A common workaround:

```asm
;===============================================================================
; ACIA_SEND_BYTE_SAFE - Send with delay workaround
;===============================================================================

ACIA_SEND_BYTE_SAFE:
        PHA

        ; Wait for any previous transmission
        LDX #$10                ; Delay counter
@delay:
        DEX
        BNE @delay

        PLA
        STA ACIA1_DATA          ; Send byte
        RTS
```

---

## Common Pitfalls

### Pitfall 1: Forgetting to Initialize

```asm
; ❌ WRONG: Using ACIA without initialization
        LDA #'A'
        STA ACIA1_DATA          ; May not work!

; ✅ CORRECT: Initialize first
        JSR ACIA_INIT
        LDA #'A'
        JSR ACIA_SEND_BYTE
```

### Pitfall 2: Not Checking Status

```asm
; ❌ WRONG: Sending without checking ready
        LDA #'H'
        STA ACIA1_DATA
        LDA #'i'
        STA ACIA1_DATA          ; May overwrite first byte!

; ✅ CORRECT: Wait for TDRE
        LDA #'H'
        JSR ACIA_SEND_BYTE      ; Waits for ready
        LDA #'i'
        JSR ACIA_SEND_BYTE
```

### Pitfall 3: Wrong Baud Rate

```asm
; If characters appear garbled, check:
; 1. Crystal frequency matches expected value
; 2. Both ends use same baud rate
; 3. Control register is set correctly

; Common 9600 baud setting:
        LDA #%00011110          ; 8N1, 9600 baud
        STA ACIA1_CR
```

### Pitfall 4: Ignoring Errors

```asm
; ❌ WRONG: Ignoring status
        LDA ACIA1_DATA          ; May read garbage after error

; ✅ CORRECT: Check for errors
        JSR ACIA_CHECK_ERRORS
        BNE @handle_error
        LDA ACIA1_DATA          ; Safe to read
```

---

## Summary

| Register | Address | Purpose |
|----------|---------|---------|
| DATA | $7F80 | Transmit/Receive data |
| SR | $7F81 | Status (read) / Reset (write) |
| CMD | $7F82 | Command settings |
| CR | $7F83 | Control (baud, format) |

### Status Bits Quick Reference

| Bit | Name | Meaning |
|-----|------|---------|
| 7 | IRQ | Interrupt pending |
| 4 | TDRE | Ready to transmit |
| 3 | RDRF | Data received |
| 2 | OVRN | Overrun error |
| 1 | FE | Framing error |
| 0 | PE | Parity error |

### Typical Initialization

```asm
        LDA #$00
        STA ACIA1_SR            ; Reset
        LDA #%00011110          ; 8N1, 9600 baud
        STA ACIA1_CR
        LDA #%00001011          ; No parity, DTR active
        STA ACIA1_CMD
```

---

## Hands-On Exercises

### Exercise 1: Baud Rate Calculation

What Control Register value would you use for 19200 baud, 8N1?

**Answer:**

```asm
; Bit 7: 0 = 1 stop bit
; Bits 6-5: 00 = 8 data bits
; Bit 4: 1 = internal baud rate
; Bits 3-0: 1111 = 19200 baud
        LDA #%00011111          ; = $1F
        STA ACIA1_CR
```

### Exercise 2: Wait for Transmit Ready

Write code that waits for the transmitter to be ready using the BIT
instruction.

**Answer:**

```asm
wait_tdre:
        LDA #%00010000          ; TDRE mask
        BIT ACIA1_SR            ; Test against status
        BEQ wait_tdre           ; Loop if TDRE = 0
        ; Ready to send!
```

### Exercise 3: Send with Newline

Write a subroutine that sends a character and automatically adds CR+LF if
the character is a carriage return.

**Answer:**

```asm
SEND_WITH_NEWLINE:
        JSR ACIA_SEND_BYTE      ; Send the character
        CMP #$0D                ; Was it CR?
        BNE @done
        LDA #$0A                ; Send LF after CR
        JSR ACIA_SEND_BYTE
@done:
        RTS
```

---

## Next Steps

Now that you understand the ACIA, explore:

- [USB FIFO](usb-fifo.md) - The board's primary communication method
- [VIA Overview](via-overview.md) - General-purpose I/O
- [Interrupts](../concepts/interrupts.md) - Interrupt-driven I/O

---

*The ACIA: Classic serial communication for the 65C02!*
