# Memory-Mapped I/O

## Introduction

When you write `STA $7FE1` on the W65C02SXB, you're not storing data in
RAM—you're sending a byte to the USB chip! This is **Memory-Mapped I/O**:
hardware devices appear as memory addresses, and the same `LDA`/`STA`
instructions that access RAM also control hardware.

Think of it like a street of houses:

- Houses at addresses $0000-$7EFF are **RAM** (storage)
- Houses at addresses $7F80-$7FEF are **hardware devices** (I/O chips)
- Houses at addresses $8000-$FFFF are **ROM** (program storage)

The CPU doesn't know the difference—it just reads and writes to addresses.
The hardware design determines what lives at each address.

```text
┌─────────────────────────────────────────────────────────────┐
│                  Memory-Mapped I/O Concept                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   CPU Address Bus                                            │
│        │                                                     │
│        ▼                                                     │
│   ┌─────────┐                                                │
│   │ Address │─────┬─────────────────────────────┐            │
│   │ Decoder │     │                             │            │
│   └─────────┘     │                             │            │
│        │          │                             │            │
│        ▼          ▼                             ▼            │
│   ┌────────┐ ┌────────┐                    ┌────────┐        │
│   │  RAM   │ │  I/O   │                    │  ROM   │        │
│   │$0000-  │ │ Chips  │                    │$8000-  │        │
│   │ $7F7F  │ │$7F80-  │                    │ $FFFF  │        │
│   │        │ │ $7FEF  │                    │        │        │
│   └────────┘ └────────┘                    └────────┘        │
│                                                              │
│   Same LDA/STA instructions access all three!                │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

This guide explains how memory-mapped I/O works and how the W65C02SXB uses
it to communicate with hardware.

---

## Prerequisites

Before reading this guide, you should understand:

- [65C02 Registers](registers.md) - A, X, Y registers
- [Addressing Modes](addressing-modes.md) - How to access memory
- [Memory Map](../architecture/memory-map.md) - Overview of address space

---

## What is Memory-Mapped I/O

### The Concept

In memory-mapped I/O, hardware registers are assigned addresses in the CPU's
normal address space. To the CPU, reading from $7FE1 looks identical to
reading from $1000—both use the same `LDA` instruction.

```asm
;===============================================================================
; Memory-Mapped I/O - Same instructions, different effects
;===============================================================================

; Reading from RAM:
        LDA $1000               ; Load byte stored in RAM at $1000

; Reading from I/O:
        LDA $7FE1               ; Load byte from USB FIFO data register
                                ; This actually receives data from USB!

; Writing to RAM:
        STA $1000               ; Store A to RAM at $1000

; Writing to I/O:
        STA $7FE1               ; Send A to USB FIFO
                                ; This actually transmits data over USB!
```

### Alternative: Port-Mapped I/O

Some CPUs (like x86) have separate `IN` and `OUT` instructions for I/O,
with a separate address space. The 65C02 doesn't—everything is memory-mapped.

| Approach | Instructions | Example CPUs |
|----------|--------------|--------------|
| Memory-Mapped | LDA, STA, etc. | 65C02, ARM, RISC-V |
| Port-Mapped | IN, OUT | x86, Z80 |

Memory-mapped I/O is simpler: all addressing modes work with hardware!

---

## The W65C02SXB I/O Map

The W65C02SXB has four I/O chips in the address range $7F80-$7FEF:

```text
┌─────────────────────────────────────────────────────────────┐
│              W65C02SXB I/O Address Map                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  $7F80-$7F8F   ACIA1 (W65C51N)  ─── Serial UART              │
│                                      (optional, 16 bytes)    │
│                                                              │
│  $7F90-$7F9F   (unused)         ─── Reserved                 │
│                                                              │
│  $7FA0-$7FAF   PIA1 (W65C21)    ─── Parallel I/O             │
│                                      (4 registers, 16 bytes) │
│                                                              │
│  $7FB0-$7FBF   (unused)         ─── Reserved                 │
│                                                              │
│  $7FC0-$7FCF   VIA1 (W65C22)    ─── General Purpose I/O      │
│                                      (16 registers)          │
│                                                              │
│  $7FD0-$7FDF   (unused)         ─── Reserved                 │
│                                                              │
│  $7FE0-$7FEF   VIA2 (W65C22)    ─── USB FIFO + ROM Banking   │
│                                      (16 registers)          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Quick Reference Table

| Chip | Base Address | Purpose | Key Registers |
|------|--------------|---------|---------------|
| ACIA1 | $7F80 | Serial communication | DATA, STATUS, COMMAND, CONTROL |
| PIA1 | $7FA0 | Parallel I/O | PORTA, PORTB, CRA, CRB |
| VIA1 | $7FC0 | General purpose | PORTA, PORTB, Timers, Interrupts |
| VIA2 | $7FE0 | USB + Banking | PORTA (data), PORTB (control), PCR |

---

## VIA Registers: A Detailed Look

The W65C22 VIA (Versatile Interface Adapter) is the most commonly used I/O
chip. Let's examine its registers in detail.

### VIA Register Map

Each VIA has 16 registers at consecutive addresses:

| Offset | Address (VIA2) | Register | Function |
|--------|----------------|----------|----------|
| $00 | $7FE0 | ORB/IRB | Port B Output/Input |
| $01 | $7FE1 | ORA/IRA | Port A Output/Input |
| $02 | $7FE2 | DDRB | Port B Data Direction |
| $03 | $7FE3 | DDRA | Port A Data Direction |
| $04 | $7FE4 | T1CL | Timer 1 Counter Low |
| $05 | $7FE5 | T1CH | Timer 1 Counter High |
| $06 | $7FE6 | T1LL | Timer 1 Latch Low |
| $07 | $7FE7 | T1LH | Timer 1 Latch High |
| $08 | $7FE8 | T2CL | Timer 2 Counter Low |
| $09 | $7FE9 | T2CH | Timer 2 Counter High |
| $0A | $7FEA | SR | Shift Register |
| $0B | $7FEB | ACR | Auxiliary Control |
| $0C | $7FEC | PCR | Peripheral Control |
| $0D | $7FED | IFR | Interrupt Flag Register |
| $0E | $7FEE | IER | Interrupt Enable Register |
| $0F | $7FEF | ORA/IRA | Port A (no handshake) |

### Using Symbolic Names

The firmware uses symbolic names for clarity:

```asm
;===============================================================================
; Using Symbolic Register Names
;===============================================================================
.include "w65c02sxb.inc"        ; Defines VIA2, VIA2_ORA, etc.

; These are equivalent:
        LDA $7FE1               ; Hardcoded address (unclear)
        LDA VIA2_ORA            ; Symbolic name (clear!)

; The include file defines:
; VIA2      = $7FE0
; VIA2_ORA  = VIA2 + $01 = $7FE1
```

Always use symbolic names—they make code readable and maintainable.

---

## Data Direction Registers

Before using a port, you must configure each pin as input or output using
the Data Direction Register (DDR).

### The DDR Concept

```text
┌─────────────────────────────────────────────────────────────┐
│              Data Direction Register (DDR)                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   DDR bit = 0  →  Pin is INPUT  (read from external device)  │
│   DDR bit = 1  →  Pin is OUTPUT (write to external device)   │
│                                                              │
│   Example: DDRA = %11110000                                  │
│                                                              │
│   Port A:  [7][6][5][4][3][2][1][0]                          │
│   DDR:      1  1  1  1  0  0  0  0                           │
│   Mode:    OUT OUT OUT OUT IN IN IN IN                       │
│                                                              │
│   Upper 4 bits are outputs, lower 4 bits are inputs          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Configuring Port Direction

```asm
;===============================================================================
; Configuring Data Direction
;===============================================================================

; Make all Port A pins outputs:
        LDA #$FF                ; All bits = 1
        STA VIA2_DDRA           ; DDRA = $FF → all output

; Make all Port A pins inputs:
        LDA #$00                ; All bits = 0
        STA VIA2_DDRA           ; DDRA = $00 → all input

; Mixed: upper nibble output, lower nibble input:
        LDA #$F0                ; %11110000
        STA VIA2_DDRA           ; Bits 7-4 output, bits 3-0 input
```

### USB FIFO Port Configuration

On VIA2, Port A connects to the USB FIFO data bus, Port B to control signals:

```asm
;===============================================================================
; USB FIFO Port Configuration (from firmware)
;===============================================================================

; Port B configuration for USB control:
;   Bit 0: TXE# (input)  - FT245 transmit buffer empty
;   Bit 1: RXF# (input)  - FT245 receive buffer full
;   Bit 2: WR   (output) - Write strobe
;   Bit 3: RD#  (output) - Read strobe

        LDA #%00001100          ; Bits 2,3 output; bits 0,1 input
        STA VIA2_DDRB           ; Configure Port B

; Port A: 8-bit bidirectional data bus
; Direction changes based on read/write operation:
        LDA #$00                ; All input (for receiving)
        STA VIA2_DDRA           ; Configure Port A as input
```

---

## Reading from I/O Ports

Reading from a port returns the current state of the pins.

### Input Port Reading

```asm
;===============================================================================
; Reading Input Pins
;===============================================================================

; Read USB control status:
        LDA VIA2_IRB            ; Read Port B
        AND #%00000010          ; Isolate bit 1 (RXF#)
        BNE @no_data            ; If bit 1 = 1, no data available
        ; Data is available!

; Read USB data byte:
        LDA VIA2_IRA            ; Read Port A (USB data bus)
        STA received_byte       ; Store the received byte
```

### Checking Individual Bits

```asm
;===============================================================================
; Checking Status Bits
;===============================================================================

; Check if USB can accept data (TXE# = bit 0):
wait_for_tx_ready:
        LDA VIA2_IRB            ; Read Port B
        AND #%00000001          ; Isolate TXE# (bit 0)
        BNE wait_for_tx_ready   ; Loop if TXE# = 1 (not ready)
        ; TXE# = 0, transmitter ready!

; Alternative using BIT instruction:
wait_for_rx_data:
        LDA #%00000010          ; Mask for RXF# (bit 1)
        BIT VIA2_IRB            ; Test against Port B
        BNE wait_for_rx_data    ; Loop if RXF# = 1 (no data)
        ; RXF# = 0, data available!
```

---

## Writing to I/O Ports

Writing to an output port sets the pin voltages.

### Output Port Writing

```asm
;===============================================================================
; Writing to Output Pins
;===============================================================================

; Send byte to USB FIFO:
        LDA #$FF                ; Set Port A as output
        STA VIA2_DDRA

        LDA byte_to_send        ; Get byte to send
        STA VIA2_ORA            ; Write to Port A (USB data bus)

; Pulse the WR strobe (bit 2):
        LDA #%00000100          ; WR = 1
        STA VIA2_ORB            ; Rising edge

        LDA #%00000000          ; WR = 0
        STA VIA2_ORB            ; Falling edge
```

### Preserving Other Bits

When modifying specific bits, preserve the others:

```asm
;===============================================================================
; Modifying Specific Bits (Read-Modify-Write)
;===============================================================================

; Set bit 2 without changing other bits:
        LDA VIA2_ORB            ; Read current value
        ORA #%00000100          ; Set bit 2
        STA VIA2_ORB            ; Write back

; Clear bit 3 without changing other bits:
        LDA VIA2_ORB            ; Read current value
        AND #%11110111          ; Clear bit 3
        STA VIA2_ORB            ; Write back

; Toggle bit 2:
        LDA VIA2_ORB            ; Read current value
        EOR #%00000100          ; Toggle bit 2
        STA VIA2_ORB            ; Write back
```

---

## Same Address, Different Functions

A key concept: the same address can have different functions for read vs write!

### Read vs Write Registers

```text
┌─────────────────────────────────────────────────────────────┐
│           Same Address, Different Functions                  │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Address $7FE0 (VIA2 Port B):                               │
│                                                              │
│   ┌─────────────────────────────────────────────┐            │
│   │ LDA $7FE0  →  Reads IRB (Input Register B)  │            │
│   │               Returns actual pin states      │            │
│   └─────────────────────────────────────────────┘            │
│                                                              │
│   ┌─────────────────────────────────────────────┐            │
│   │ STA $7FE0  →  Writes ORB (Output Register B)│            │
│   │               Sets output latch values       │            │
│   └─────────────────────────────────────────────┘            │
│                                                              │
│   IRB reads pins, ORB controls outputs!                      │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Example: Port with Mixed Directions

```asm
;===============================================================================
; Mixed Direction Port Operation
;===============================================================================

; VIA2 Port B: bits 0-1 input, bits 2-3 output
        LDA #%00001100
        STA VIA2_DDRB

; Writing only affects output pins (bits 2-3):
        LDA #%00000100          ; Set bit 2, clear bit 3
        STA VIA2_ORB            ; Only bits 2-3 are affected

; Reading returns ALL pins:
        LDA VIA2_IRB            ; Gets bits 0-1 from external,
                                ; bits 2-3 from output latch
```

---

## Special Register Behaviors

Some I/O registers have side effects beyond simple read/write.

### Timer Registers

Reading or writing timer registers triggers actions:

```asm
;===============================================================================
; Timer Side Effects
;===============================================================================

; Writing T1CH ($7FC5) starts the timer:
        LDA #$FF
        STA VIA1_T1LL           ; Load low byte latch
        LDA #$03
        STA VIA1_T1LH           ; Load high byte latch
        STA VIA1_T1CH           ; Write high counter → starts timer!

; Reading T1CL ($7FC4) clears the interrupt flag:
        LDA VIA1_T1CL           ; Read low counter
                                ; Side effect: clears T1 interrupt flag
```

### Interrupt Flag Register

Writing 1s to IFR **clears** those flags (not sets!):

```asm
;===============================================================================
; Clearing Interrupt Flags
;===============================================================================

; Check which interrupt occurred:
        LDA VIA1_IFR            ; Read interrupt flags
        AND #%01000000          ; Check Timer 1 flag (bit 6)
        BEQ @not_timer1

; Clear Timer 1 interrupt flag:
        LDA #%01000000          ; Write 1 to bit 6
        STA VIA1_IFR            ; Clears the T1 flag!

@not_timer1:
```

### Interrupt Enable Register

The high bit determines set/clear mode:

```asm
;===============================================================================
; Interrupt Enable Register (IER)
;===============================================================================

; Enable Timer 1 interrupt:
        LDA #%11000000          ; Bit 7 = 1 (set mode), bit 6 = T1
        STA VIA1_IER            ; Enables T1 interrupt

; Disable Timer 1 interrupt:
        LDA #%01000000          ; Bit 7 = 0 (clear mode), bit 6 = T1
        STA VIA1_IER            ; Disables T1 interrupt

; Enable multiple interrupts at once:
        LDA #%10000011          ; Set mode, enable CA1 and CA2
        STA VIA1_IER
```

---

## PCR: Peripheral Control Register

The PCR controls handshake lines CA1, CA2, CB1, CB2.

### PCR Bit Layout

```text
┌─────────────────────────────────────────────────────────────┐
│              PCR Register ($7FEC for VIA2)                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit:    7     6     5     4     3     2     1     0        │
│         ├─────────────┼───┼─────────────┼───┤                │
│         │   CB2 Mode  │CB1│   CA2 Mode  │CA1│                │
│         │   (3 bits)  │   │   (3 bits)  │   │                │
│         └─────────────┴───┴─────────────┴───┘                │
│                                                              │
│   CB1/CA1 (1 bit each):                                      │
│     0 = Interrupt on negative edge                           │
│     1 = Interrupt on positive edge                           │
│                                                              │
│   CB2/CA2 (3 bits each):                                     │
│     000 = Input, negative edge interrupt                     │
│     001 = Input, negative edge, independent interrupt        │
│     010 = Input, positive edge interrupt                     │
│     011 = Input, positive edge, independent interrupt        │
│     100 = Handshake output                                   │
│     101 = Pulse output                                       │
│     110 = Manual output low                                  │
│     111 = Manual output high                                 │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### ROM Banking via PCR

On the W65C02SXB, VIA2's CA1 and CB1 control ROM bank selection:

```asm
;===============================================================================
; ROM Bank Selection via PCR
;===============================================================================

; PCR bits for bank selection:
;   Bit 0 (CA1): Bank address bit A15
;   Bit 4 (CB1): Bank address bit A16
;
; Bank = (CB1 << 1) | CA1

; Select Bank 0 (CA1=0, CB1=0):
        LDA #%00000000
        STA VIA2_PCR

; Select Bank 1 (CA1=0, CB1=1):
        LDA #%00010000
        STA VIA2_PCR

; Select Bank 2 (CA1=1, CB1=0):
        LDA #%00000001
        STA VIA2_PCR

; Select Bank 3 (CA1=1, CB1=1) - Default/Firmware:
        LDA #%00010001
        STA VIA2_PCR
```

---

## ACIA: Serial Communication

The W65C51N ACIA provides asynchronous serial communication.

### ACIA Register Map

| Offset | Address | Register | Read Function | Write Function |
|--------|---------|----------|---------------|----------------|
| $00 | $7F80 | DATA | Receive data | Transmit data |
| $01 | $7F81 | SR | Status flags | Reset |
| $02 | $7F82 | CMD | — | Command settings |
| $03 | $7F83 | CR | — | Control settings |

### ACIA Status Bits

```text
┌─────────────────────────────────────────────────────────────┐
│              ACIA Status Register ($7F81)                    │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit 7: IRQ     - Interrupt occurred                        │
│   Bit 6: DSR     - Data Set Ready (active low)               │
│   Bit 5: DCD     - Data Carrier Detect (active low)          │
│   Bit 4: TDRE    - Transmit Data Register Empty              │
│   Bit 3: RDRF    - Receive Data Register Full                │
│   Bit 2: OVRN    - Overrun error                             │
│   Bit 1: FE      - Framing error                             │
│   Bit 0: PE      - Parity error                              │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Serial Communication Example

```asm
;===============================================================================
; ACIA Serial Communication (if installed)
;===============================================================================

; Initialize ACIA:
        LDA #$00                ; Reset ACIA
        STA ACIA1_SR

        LDA #%00001011          ; No parity, no echo, TX interrupt off
        STA ACIA1_CMD

        LDA #%00011111          ; 19200 baud, 8N1
        STA ACIA1_CR

; Send a byte:
send_serial:
        LDA ACIA1_SR            ; Read status
        AND #%00010000          ; Check TDRE (bit 4)
        BEQ send_serial         ; Wait until transmitter ready
        LDA byte_to_send
        STA ACIA1_DATA          ; Transmit!

; Receive a byte:
receive_serial:
        LDA ACIA1_SR            ; Read status
        AND #%00001000          ; Check RDRF (bit 3)
        BEQ receive_serial      ; Wait until data available
        LDA ACIA1_DATA          ; Read received byte
```

---

## PIA: Parallel Interface Adapter

The W65C21 PIA provides additional parallel I/O with simpler functionality
than the VIA.

### PIA Register Access

The PIA has a clever design: the same address accesses either the Data
Direction Register or the Output Register, depending on a control bit:

```text
┌─────────────────────────────────────────────────────────────┐
│              PIA Register Selection                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Address $7FA0:                                             │
│     If CRA bit 2 = 0  →  Access DDRA (direction)             │
│     If CRA bit 2 = 1  →  Access ORA (data)                   │
│                                                              │
│   Address $7FA2:                                             │
│     If CRB bit 2 = 0  →  Access DDRB (direction)             │
│     If CRB bit 2 = 1  →  Access ORB (data)                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### PIA Configuration Example

```asm
;===============================================================================
; PIA Port Configuration
;===============================================================================

; Configure Port A as all outputs:

; Step 1: Select DDRA (clear CRA bit 2)
        LDA PIA1_CRA            ; Read control register
        AND #%11111011          ; Clear bit 2
        STA PIA1_CRA            ; Now $7FA0 accesses DDRA

; Step 2: Set direction
        LDA #$FF                ; All bits = output
        STA PIA1_DDRA           ; Configure direction

; Step 3: Select ORA (set CRA bit 2)
        LDA PIA1_CRA            ; Read control register
        ORA #%00000100          ; Set bit 2
        STA PIA1_CRA            ; Now $7FA0 accesses ORA

; Step 4: Write data
        LDA #$55
        STA PIA1_ORA            ; Output $55 on Port A
```

---

## I/O Timing Considerations

When working with I/O, timing can be critical.

### Bus Timing

The CPU needs time to access external devices:

```asm
;===============================================================================
; I/O Access Timing
;===============================================================================

; Most I/O accesses take 4+ cycles:
        LDA VIA2_IRA            ; 4 cycles (absolute addressing)

; Multiple accesses may need delays:
        STA VIA2_ORA            ; Set data
        NOP                     ; Wait for data to stabilize
        NOP
        LDA #%00000100          ; Prepare strobe
        STA VIA2_ORB            ; Assert strobe
```

### Read-Modify-Write Timing

RMW instructions (INC, DEC, ASL, etc.) perform read-then-write.
This can cause issues with some I/O registers:

```asm
;===============================================================================
; Read-Modify-Write Caution
;===============================================================================

; ❌ AVOID: RMW on I/O can cause problems
        INC VIA1_ORB            ; Reads port, increments, writes back
                                ; Input pins may change between read/write!

; ✅ BETTER: Explicit read-modify-write
        LDA VIA1_ORB            ; Read
        CLC
        ADC #$01                ; Modify
        STA VIA1_ORB            ; Write
```

---

## Complete USB Receive Example

Let's put it all together with a complete USB receive routine:

```asm
;===============================================================================
; USB_RECEIVE_BYTE - Receive a byte from USB FIFO
;===============================================================================
; Inputs:
;   None
; Outputs:
;   A = Received byte
;   Carry = 0 if success, 1 if timeout
; Modifies:
;   A, X flags
;===============================================================================

USB_RECEIVE_BYTE:
        ; Wait for RXF# to go low (data available)
        LDX #$00                ; Timeout counter

@wait_data:
        LDA VIA2_IRB            ; Read Port B status
        AND #%00000010          ; Check RXF# (bit 1)
        BEQ @data_ready         ; RXF# = 0 means data ready

        DEX                     ; Decrement timeout
        BNE @wait_data          ; Loop if not timed out

        SEC                     ; Set carry = timeout
        RTS

@data_ready:
        ; Assert RD# (bit 3 = 0)
        LDA VIA2_ORB            ; Read current output
        AND #%11110111          ; Clear bit 3 (RD# active)
        STA VIA2_ORB

        ; Read the data
        LDA VIA2_IRA            ; Read Port A (data bus)
        PHA                     ; Save received byte

        ; Deassert RD# (bit 3 = 1)
        LDA VIA2_ORB
        ORA #%00001000          ; Set bit 3 (RD# inactive)
        STA VIA2_ORB

        PLA                     ; Restore received byte
        CLC                     ; Clear carry = success
        RTS
```

---

## Complete USB Transmit Example

```asm
;===============================================================================
; USB_SEND_BYTE - Send a byte via USB FIFO
;===============================================================================
; Inputs:
;   A = Byte to send
; Outputs:
;   Carry = 0 if success, 1 if timeout
; Modifies:
;   A, X, flags
;===============================================================================

USB_SEND_BYTE:
        PHA                     ; Save byte to send

        ; Wait for TXE# to go low (ready to accept)
        LDX #$00                ; Timeout counter

@wait_ready:
        LDA VIA2_IRB            ; Read Port B status
        AND #%00000001          ; Check TXE# (bit 0)
        BEQ @ready              ; TXE# = 0 means ready

        DEX
        BNE @wait_ready

        PLA                     ; Discard saved byte
        SEC                     ; Set carry = timeout
        RTS

@ready:
        ; Set Port A as output
        LDA #$FF
        STA VIA2_DDRA

        ; Write the data
        PLA                     ; Get byte to send
        STA VIA2_ORA            ; Put on data bus

        ; Pulse WR (bit 2)
        LDA VIA2_ORB
        ORA #%00000100          ; Set WR high
        STA VIA2_ORB

        AND #%11111011          ; Set WR low
        STA VIA2_ORB

        ; Set Port A back to input
        LDA #$00
        STA VIA2_DDRA

        CLC                     ; Clear carry = success
        RTS
```

---

## Common Pitfalls

### Pitfall 1: Forgetting to Set DDR

```asm
; ❌ WRONG: Port A defaults to input!
        LDA #$55
        STA VIA1_ORA            ; Data goes nowhere - pins are inputs!

; ✅ CORRECT: Configure direction first
        LDA #$FF
        STA VIA1_DDRA           ; Set Port A as output
        LDA #$55
        STA VIA1_ORA            ; Now data appears on pins
```

### Pitfall 2: Confusing IRA and ORA

```asm
; IRA reads actual pin states
; ORA reads the output latch (what you wrote)

; With input pins:
        LDA #$00
        STA VIA1_DDRA           ; Port A = input
        LDA VIA1_IRA            ; Reads external signals ✅
        LDA VIA1_ORA            ; Reads output latch (not useful) ❌
```

### Pitfall 3: Polling the Wrong Status Bit

```asm
; ❌ WRONG: Checking wrong bit
        LDA VIA2_IRB
        AND #%00000001          ; TXE# for transmit ready
        BEQ @receive            ; Should be checking RXF# for receive!

; ✅ CORRECT: Match status bit to operation
        ; For receive: check RXF# (bit 1)
        AND #%00000010
        BEQ @data_ready

        ; For transmit: check TXE# (bit 0)
        AND #%00000001
        BEQ @tx_ready
```

### Pitfall 4: Active-Low Signal Confusion

```asm
; Many signals are active-low (indicated by # suffix)
; RXF# = 0 means data IS available (counter-intuitive!)

; ❌ WRONG: Waiting for bit to be SET
@wait:
        LDA VIA2_IRB
        AND #%00000010          ; RXF#
        BNE @data_ready         ; Wrong! RXF#=1 means NO data

; ✅ CORRECT: Waiting for bit to be CLEAR
@wait:
        LDA VIA2_IRB
        AND #%00000010          ; RXF#
        BEQ @data_ready         ; RXF#=0 means data available
```

---

## Summary

| Concept | Description |
|---------|-------------|
| Memory-Mapped I/O | Hardware registers appear as memory addresses |
| DDR | Data Direction Register: 0=input, 1=output |
| IRB/IRA | Input registers: read actual pin states |
| ORB/ORA | Output registers: control output pins |
| PCR | Peripheral Control: handshake line configuration |
| IFR | Interrupt Flags: write 1 to clear |
| IER | Interrupt Enable: bit 7 controls set/clear mode |
| Active-Low | Signals with # suffix: 0=active, 1=inactive |

### W65C02SXB I/O Summary

| Chip | Base | Primary Use | Key Feature |
|------|------|-------------|-------------|
| ACIA1 | $7F80 | Serial | Optional UART |
| PIA1 | $7FA0 | Parallel I/O | Simple ports |
| VIA1 | $7FC0 | General I/O | Timers, interrupts |
| VIA2 | $7FE0 | USB + ROM | FT245 + banking |

---

## Hands-On Exercises

### Exercise 1: DDR Configuration

What does this code configure?

```asm
        LDA #%01010101
        STA VIA1_DDRA
```

**Answer:**

Port A pins are alternating input/output:

- Bits 0, 2, 4, 6 = Output
- Bits 1, 3, 5, 7 = Input

### Exercise 2: Status Checking

Write code to check if the USB FIFO has data available (RXF# at VIA2
Port B bit 1):

**Answer:**

```asm
        LDA VIA2_IRB            ; Read Port B
        AND #%00000010          ; Isolate bit 1 (RXF#)
        BEQ data_available      ; RXF# = 0 means data ready
        ; No data...
data_available:
        ; Data is available
```

### Exercise 3: LED Toggle (Hypothetical)

Assuming an LED is connected to VIA1 Port B bit 0 (output), write code to
toggle it:

**Answer:**

```asm
        ; First, ensure bit 0 is output:
        LDA VIA1_DDRB
        ORA #%00000001          ; Set bit 0 as output
        STA VIA1_DDRB

        ; Toggle the LED:
        LDA VIA1_ORB            ; Read current state
        EOR #%00000001          ; Toggle bit 0
        STA VIA1_ORB            ; Write back
```

---

## Next Steps

Now that you understand memory-mapped I/O, explore:

- [VIA Overview](../hardware/via-overview.md) - Deep dive into VIA features
- [USB FIFO](../hardware/usb-fifo.md) - Complete USB communication guide
- [ROM Banking](../hardware/rom-banking.md) - PCR for bank switching
- [Interrupts](interrupts.md) - VIA interrupt capabilities

---

*Memory-mapped I/O is the bridge between software and hardware!*
