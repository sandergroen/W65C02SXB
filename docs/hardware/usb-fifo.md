# USB FIFO Interface (FT245RL)

## Introduction

The W65C02SXB communicates with your PC through USB, but **not** in the way you might expect! Instead of a serial UART (like most microcontrollers), it uses an **FT245RL USB FIFO** chip.

What's the difference?

| Feature | UART (Serial) | FIFO (FT245RL) |
| --------- | --------------- | ---------------- |
| Data transfer | Bit by bit | Byte at a time |
| Timing | Baud rate critical | Self-paced |
| Protocol | Start/stop bits | Simple handshake |
| Speed | Limited by baud | Up to 1MB/s |

Think of the FT245RL as a **mailbox system**:

- **Sending to PC**: Put a letter (byte) in the outbox, raise the flag
- **Receiving from PC**: Check if the flag is up, take the letter

In this document, we'll explore exactly how the FT245RL works and how the firmware uses it.

## Prerequisites

Before diving in, you should understand:

- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as memory
- [VIA Overview](via-overview.md) - Basic VIA register concepts

## FT245RL Overview

### What is a FIFO?

**FIFO** stands for **First In, First Out**. It's a buffer (queue) where:

- Data enters on one side (from USB/PC)
- Data exits on the other side (to CPU)
- First byte in is first byte out

```text
PC/USB side                              CPU side
    │                                        │
    │    ┌────────────────────────┐          │
    └───►│ RX FIFO (128 bytes)    │─────────►│ Read by 65C02
         └────────────────────────┘
         
    ┌───►│ TX FIFO (128 bytes)    │◄─────────│ Written by 65C02
    │    └────────────────────────┘          │
    │                                        │
    ▼                                        │
  To PC                                      
```

The FT245RL has:

- **128-byte receive buffer** (PC → SXB)
- **128-byte transmit buffer** (SXB → PC)

### Why FIFO Instead of UART?

1. **Simpler protocol** - No baud rate, no start/stop bits
2. **Faster** - Up to 1 megabyte per second
3. **Self-paced** - CPU reads/writes when ready
4. **More forgiving** - No timing errors or overruns

---

## Hardware Connection

The FT245RL connects to **VIA2** at base address $7FE0:

```text
┌─────────────────────────────────────────────────────────────┐
│                        FT245RL                              │
│                     USB FIFO Chip                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────┐        ┌─────────┐        ┌─────────┐          │
│  │  USB    │        │   TX    │        │   RX    │          │
│  │Connector│◄──────►│  FIFO   │◄──────►│  FIFO   │          │
│  │         │        │ (128B)  │        │ (128B)  │          │
│  └─────────┘        └────┬────┘        └────┬────┘          │
│                          │                  │               │
│                          └────────┬─────────┘               │
│                                   │                         │
└───────────────────────────────────┼─────────────────────────┘
                                    │
            ┌───────────────────────┴───────────────────────┐
            │                                               │
            ▼                                               ▼
    ┌───────────────┐                             ┌───────────────┐
    │  VIA2 Port A  │                             │  VIA2 Port B  │
    │    ($7FE1)    │                             │    ($7FE0)    │
    │               │                             │               │
    │   D0 ◄───────►│ FT245 D0                    │ PB0 ◄──────── │ TXE#
    │   D1 ◄───────►│ FT245 D1                    │ PB1 ◄──────── │ RXF#
    │   D2 ◄───────►│ FT245 D2                    │ PB2 ────────► │ WR
    │   D3 ◄───────►│ FT245 D3                    │ PB3 ────────► │ RD#
    │   D4 ◄───────►│ FT245 D4                    │ PB4  (unused) │
    │   D5 ◄───────►│ FT245 D5                    │ PB5  (unused) │
    │   D6 ◄───────►│ FT245 D6                    │ PB6  (unused) │
    │   D7 ◄───────►│ FT245 D7                    │ PB7  (unused) │
    │               │                             │               │
    └───────────────┘                             └───────────────┘
         8-bit                                      Control
      Data Bus                                      Signals
```

### Pin Functions

| FT245 Pin | VIA2 | Direction | Function |
| ----------- | ------ | ----------- | ---------- |
| D0-D7 | Port A | Bidirectional | 8-bit parallel data bus |
| TXE# | PB0 | Input | **T**ransmit **E**mpty - LOW when can send |
| RXF# | PB1 | Input | **R**eceive **F**ull - LOW when data available |
| WR | PB2 | Output | **W**rite strobe - pulse HIGH to send byte |
| RD# | PB3 | Output | **R**ea**D** strobe - hold LOW to read byte |

The `#` symbol means **active low** - the signal does its job when it's 0, not 1.

---

## VIA2 Register Map

| Address | Register | Read/Write | Function |
| --------- | ---------- | ------------ | ---------- |
| $7FE0 | ORB/IRB | R/W | Port B data (control signals) |
| $7FE1 | ORA/IRA | R/W | Port A data (USB data bus) |
| $7FE2 | DDRB | R/W | Port B direction register |
| $7FE3 | DDRA | R/W | Port A direction register |
| $7FEC | PCR | R/W | Peripheral control (also ROM banking!) |

### Data Direction Registers

The DDR registers control whether each pin is an input or output:

- **Bit = 0** → That pin is an INPUT
- **Bit = 1** → That pin is an OUTPUT

**For USB communication:**

```asm
; Port B: bits 0-1 input (TXE#, RXF#), bits 2-3 output (WR, RD#)
lda     #$0C            ; %00001100
sta     VIA2_DDRB       ; $7FE2

; Port A: depends on operation
; Reading:  DDRA = $00 (all inputs)
; Writing:  DDRA = $FF (all outputs)
```

---

## Control Signals Explained

### TXE# (Transmit Buffer Empty) - PB0

```text
TXE# Status:
┌─────────────────────────────────────────────────┐
│                                                 │
│   TXE# = 0 (LOW)   →  "I can accept a byte"    │
│   TXE# = 1 (HIGH)  →  "TX buffer full, wait!"  │
│                                                 │
└─────────────────────────────────────────────────┘
```

Before sending, always check TXE#:

```asm
; Check if we can send
@wait_txe:
        lda     VIA2_ORB        ; Read Port B
        and     #$01            ; Mask bit 0 (TXE#)
        bne     @wait_txe       ; Loop if TXE# = 1 (can't send yet)
        ; TXE# = 0, safe to send!
```

### RXF# (Receive Buffer Full) - PB1

```text
RXF# Status:
┌─────────────────────────────────────────────────┐
│                                                 │
│   RXF# = 0 (LOW)   →  "Data waiting for you!"  │
│   RXF# = 1 (HIGH)  →  "RX buffer empty"        │
│                                                 │
└─────────────────────────────────────────────────┘
```

Before reading, check RXF#:

```asm
; Check if data is available
@wait_rxf:
        lda     #$02            ; Bit 1 mask
        bit     VIA2_ORB        ; Test RXF#
        bne     @wait_rxf       ; Loop if RXF# = 1 (no data)
        ; RXF# = 0, data available!
```

### WR (Write Strobe) - PB2

To send a byte, **pulse WR high then low**:

```text
Write Sequence:
                    ┌───┐
        WR    ──────┘   └──────
              idle  ↑   ↓  idle
                  HIGH LOW
                    
        Data  ══════╬═══╬══════
               valid during pulse
```

### RD# (Read Strobe) - PB3

To read a byte, **pull RD# low, read, then release**:

```text
Read Sequence:
              ──────┐   ┌──────
        RD#         └───┘
              idle  ↓   ↑  idle
                   LOW HIGH
                    
        Data  ──────╬═══╬──────
                    valid here
```

---

## Reading a Byte from USB

Here's the complete sequence to receive one byte:

```text
Read Operation Timeline:

Step 1: Check RXF#
        ┌─────────────────────────────────────────────┐
        │ Loop: Is RXF# = 0?                          │
        │       No  → Keep checking (data not ready)  │
        │       Yes → Proceed to step 2               │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 2: Assert RD# (pull low)
        ┌─────────────────────────────────────────────┐
        │ Set PB3 = 0 (RD# active)                    │
        │ FT245 places byte on D0-D7                  │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 3: Wait for data setup (a few NOPs)
        ┌─────────────────────────────────────────────┐
        │ Short delay for data lines to stabilize     │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 4: Read Port A
        ┌─────────────────────────────────────────────┐
        │ LDA VIA2_ORA ($7FE1)                        │
        │ Byte is now in Accumulator                  │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 5: Deassert RD# (release high)
        ┌─────────────────────────────────────────────┐
        │ Set PB3 = 1 (RD# inactive)                  │
        │ FT245 removes byte, advances FIFO           │
        └─────────────────────────────────────────────┘
```

### Read Routine in Firmware

📁 Located at $84CB in ROM

```asm
USB_RECEIVE_BYTE:
        lda     #$00            ; Set Port A as input
        sta     VIA2_DDRA       ; All 8 bits = input
        
@wait_rxf:
        lda     #$02            ; Bit 1 = RXF# mask
        bit     VIA2_ORB        ; Test RXF# status
        bne     @wait_rxf       ; Loop while RXF# = 1
        
        ; RXF# = 0, data available!
        lda     VIA2_ORB        ; Read Port B
        ora     #$08            ; Ensure bit 3 set (RD# high)
        tax                     ; Save in X
        and     #$F7            ; Clear bit 3 (RD# = LOW)
        sta     VIA2_ORB        ; Assert RD#
        
        nop                     ; Wait for data setup
        nop                     ; (4 cycles ≈ 500ns at 8MHz)
        nop
        nop
        
        lda     VIA2_ORA        ; Read the data byte!
        stx     VIA2_ORB        ; Deassert RD#
        rts                     ; Return with byte in A
```

---

## Writing a Byte to USB

Here's the complete sequence to send one byte:

```text
Write Operation Timeline:

Step 1: Check TXE#
        ┌─────────────────────────────────────────────┐
        │ Loop: Is TXE# = 0?                          │
        │       No  → Keep checking (buffer full)     │
        │       Yes → Proceed to step 2               │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 2: Set Port A as output
        ┌─────────────────────────────────────────────┐
        │ DDRA = $FF (all outputs)                    │
        │ Write byte to ORA                           │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 3: Pulse WR high
        ┌─────────────────────────────────────────────┐
        │ Set PB2 = 1 (WR active)                     │
        │ FT245 latches the byte                      │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 4: Pulse WR low
        ┌─────────────────────────────────────────────┐
        │ Set PB2 = 0 (WR inactive)                   │
        │ Byte is now in TX FIFO                      │
        └─────────────────────────────────────────────┘
                              │
                              ▼
Step 5: Set Port A back to input
        ┌─────────────────────────────────────────────┐
        │ DDRA = $00 (all inputs)                     │
        │ Releases data bus                           │
        └─────────────────────────────────────────────┘
```

### Write Routine in Firmware

📁 Located at $84F0 in ROM

```asm
USB_SEND_BYTE:
        pha                     ; Save byte to send
        
@wait_txe:
        lda     VIA2_ORB        ; Read Port B
        and     #$01            ; Test TXE# (bit 0)
        bne     @wait_txe       ; Loop while TXE# = 1
        
        ; TXE# = 0, can send!
        lda     #$FF            ; Set Port A as output
        sta     VIA2_DDRA       ; All 8 bits = output
        
        pla                     ; Retrieve byte to send
        sta     VIA2_ORA        ; Put byte on data bus
        
        lda     VIA2_ORB        ; Read Port B
        ora     #$04            ; Set bit 2 (WR = HIGH)
        sta     VIA2_ORB        ; Assert WR
        
        and     #$FB            ; Clear bit 2 (WR = LOW)
        sta     VIA2_ORB        ; Deassert WR
        
        lda     #$00            ; Set Port A back to input
        sta     VIA2_DDRA       ; Release data bus
        rts
```

---

## Timing Diagrams

### Read Timing

```text
           ┌──────────────────────────────────────────────────────────┐
           │                                                          │
   RXF#    │     ┌─────┐                                              │
           │─────┘     └──────────────────────────────────────────────│
           │    data    data                                          │
           │   avail   taken                                          │
           │                                                          │
   RD#     │─────────────────┐         ┌──────────────────────────────│
           │                 └─────────┘                              │
           │                  active                                  │
           │                                                          │
   D0-D7   │─────────────────┬─────────┬──────────────────────────────│
           │     invalid     │  VALID  │     invalid                  │
           │                 │  DATA   │                              │
           │                                                          │
           │        ↑        ↑    ↑    ↑                              │
           │        │        │    │    │                              │
           │     check    assert read deassert                        │
           │      RXF#     RD#  Port A  RD#                           │
           └──────────────────────────────────────────────────────────┘
```

### Write Timing

```text
           ┌──────────────────────────────────────────────────────────┐
           │                                                          │
   TXE#    │     ┌─────┐                                              │
           │─────┘     └──────────────────────────────────────────────│
           │    buffer  buffer                                        │
           │    ready   busy                                          │
           │                                                          │
   D0-D7   │─────────────────┬─────────┬──────────────────────────────│
           │     invalid     │  VALID  │     invalid                  │
           │                 │  DATA   │                              │
           │                                                          │
   WR      │─────────────────────┐ ┌──────────────────────────────────│
           │                     └─┘                                  │
           │                   pulse                                  │
           │                                                          │
           │        ↑        ↑    ↑ ↑  ↑                              │
           │        │        │    │ │  │                              │
           │     check   setup  WR WR release                         │
           │      TXE#   data  hi lo   bus                            │
           └──────────────────────────────────────────────────────────┘
```

---

## Common Pitfalls

### Pitfall 1: Forgetting to Set Data Direction

```asm
; WRONG - Port A might still be output!
lda     VIA2_ORA        ; Could read our own output!

; CORRECT - Always set direction first
lda     #$00
sta     VIA2_DDRA       ; Ensure Port A is input
lda     VIA2_ORA        ; Now safely read
```

### Pitfall 2: Not Waiting for Status

```asm
; WRONG - Send without checking
sta     VIA2_ORA        ; Buffer might be full!

; CORRECT - Always check TXE# first
@wait:  lda     VIA2_ORB
        and     #$01
        bne     @wait
        sta     VIA2_ORA        ; Safe to send
```

### Pitfall 3: Wrong Strobe Polarity

```text
Remember:
  RD# = Active LOW  (pull DOWN to read)
  WR  = Active HIGH (pulse UP to write)

They're DIFFERENT! RD# has the # (active low).
```

### Pitfall 4: Conflicting Port A Usage

Port A is **bidirectional** and shared. If VIA2 has Port A set as output, the FT245 can't drive the bus:

```asm
; After sending, always release the bus!
lda     #$00
sta     VIA2_DDRA       ; Back to input mode
```

---

## FIFO vs UART Comparison

To really understand why FIFO is different, here's a detailed comparison:

### UART (What You Might Expect)

```text
Serial data stream (1 wire + ground):
          START    D0  D1  D2  D3  D4  D5  D6  D7  STOP
             ┐     ┌───┐   ┌───────┐       ┌───┐   ┌───
             └─────┘   └───┘       └───────┘   └───┘

- Fixed baud rate (9600, 115200, etc.)
- Timing must be precise
- One bit at a time
- Start and stop bits overhead
```

### FIFO (What the SXB Actually Uses)

```text
Parallel data (8 wires):
  D7 ────────────────╥─────────────────
  D6 ────────────────╫─────────────────
  D5 ────────────────╫─────────────────
  D4 ────────────────╫─────────────────  8 bits at once!
  D3 ────────────────╫─────────────────
  D2 ────────────────╫─────────────────
  D1 ────────────────╫─────────────────
  D0 ────────────────╨─────────────────

Plus control signals:
  RD# ───────────┐   ┌─────────────────
                 └───┘   (read strobe)

- No baud rate needed
- Self-paced transfers
- Full byte at once
- No start/stop overhead
```

---

## Initializing VIA2 for USB

Before using USB, the firmware configures VIA2:

```asm
;===============================================================================
; Initialize VIA2 for USB FIFO operation
;===============================================================================
INIT_USB:
        ; Port B: bits 0-1 input (status), 2-3 output (strobes)
        lda     #$0C            ; %00001100
        sta     VIA2_DDRB       ; $7FE2
        
        ; Port A: default to input (for receiving)
        lda     #$00
        sta     VIA2_DDRA       ; $7FE3
        
        ; Set initial control state
        ; RD# = HIGH (inactive), WR = LOW (inactive)
        lda     #$08            ; %00001000 (bit 3 = RD# = HIGH)
        sta     VIA2_ORB        ; $7FE0
        
        rts
```

---

## Summary

Key points about the FT245RL USB FIFO:

| Concept | Detail |
| --------- | -------- |
| **Interface type** | Parallel FIFO, NOT serial UART |
| **Data bus** | VIA2 Port A ($7FE1) - 8 bits bidirectional |
| **Status signals** | TXE# (PB0), RXF# (PB1) - active low |
| **Control signals** | WR (PB2) active high, RD# (PB3) active low |
| **Read sequence** | Check RXF#, assert RD#, read, deassert RD# |
| **Write sequence** | Check TXE#, setup data, pulse WR |
| **Buffer size** | 128 bytes each direction |
| **Speed** | Up to 1MB/s (self-paced) |

---

## Next Steps

- [USB Communication Walkthrough](../walkthroughs/usb-communication.md) - Detailed code analysis
- [Monitor Commands](../architecture/monitor-commands.md) - How commands use USB
- [VIA Overview](via-overview.md) - More about the VIA chip

---

## Hands-On Exercises

### Exercise 1: Decode the Port B Value

If you read $0A from VIA2_ORB ($7FE0), what's the status?

**Hint:** $0A = %00001010

### Exercise 2: Write a Polling Loop

Write assembly code to wait until either:

- Data is available to read (RXF# = 0), OR
- Buffer is ready to send (TXE# = 0)

### Exercise 3: Calculate Throughput

At 8MHz, if reading one byte takes approximately 30 cycles, what's the maximum theoretical throughput in bytes per second?

---

**Answers:**

**Exercise 1:**

```text
$0A = %00001010
       ││││││││
       │││││││└─ PB0 (TXE#) = 0 → Can send
       ││││││└── PB1 (RXF#) = 1 → No data available
       │││││└─── PB2 (WR)   = 0 → Not writing
       ││││└──── PB3 (RD#)  = 1 → Not reading (inactive)

Status: Ready to send, nothing to receive.
```

**Exercise 2:**

```asm
; Wait for either TXE# or RXF# to go low
@wait:  lda     VIA2_ORB        ; Read status
        and     #$03            ; Mask bits 0-1
        cmp     #$03            ; Both high?
        beq     @wait           ; Yes, keep waiting
        ; At least one is low, proceed
```

**Exercise 3:**

```text
8,000,000 cycles/second ÷ 30 cycles/byte = 266,666 bytes/second
That's approximately 260 KB/s - quite fast for an 8-bit system!
```

---

📚 **Related Documentation:**

- [FT245RL Datasheet](../../datasheets/FT245RL.pdf) - Official FTDI documentation
- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [VIA Datasheet](../../datasheets/w65c22.pdf) - W65C22 VIA details
