# VIA Overview (W65C22)

## Introduction

The **W65C22 VIA** (Versatile Interface Adapter) is one of the most powerful and flexible I/O chips in the 6502 family. Think of it as a "Swiss Army knife" for connecting the CPU to the outside world.

The W65C02SXB has **two** VIA chips:

| VIA | Address | Main Purpose |
| ----- | --------- | -------------- |
| VIA1 | $7FC0-$7FCF | General purpose I/O, user expansion |
| VIA2 | $7FE0-$7FEF | USB communication, ROM banking |

Each VIA provides:

- **Two 8-bit I/O ports** (Port A and Port B)
- **Two 16-bit timers** for delays and timing
- **A shift register** for serial data
- **Handshake lines** for synchronized I/O
- **Interrupt generation** from multiple sources

```text
                    ┌─────────────────────────────────┐
                    │         W65C22 VIA              │
                    │                                 │
   CPU Data Bus ◄───┤  D0-D7                         │
                    │                                 │
   Address Bus ─────┤  RS0-RS3    Port A (PA0-PA7) ───┼───► 8 I/O pins
                    │                                 │
   R/W, CS, φ2 ─────┤  Control    Port B (PB0-PB7) ───┼───► 8 I/O pins
                    │                                 │
          IRQ ◄─────┤  IRQ        CA1, CA2 ───────────┼───► Handshake
                    │             CB1, CB2 ───────────┼───► Handshake
                    │                                 │
                    └─────────────────────────────────┘
```

In this document, we'll explore how the VIA works and how it's used in the W65C02SXB firmware.

## Prerequisites

Before diving in, you should understand:

- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as memory addresses
- [Registers](../concepts/registers.md) - Basic CPU register concepts

---

## VIA Register Map

Each VIA has 16 registers, accessed at consecutive addresses:

| Offset | Name | Read | Write | Description |
| -------- | ------ | ------ | ------- | ------------- |
| $0 | ORB/IRB | IRB | ORB | Port B data |
| $1 | ORA/IRA | IRA | ORA | Port A data |
| $2 | DDRB | DDRB | DDRB | Port B data direction |
| $3 | DDRA | DDRA | DDRA | Port A data direction |
| $4 | T1C-L | T1C-L | T1L-L | Timer 1 counter/latch low |
| $5 | T1C-H | T1C-H | T1C-H | Timer 1 counter high |
| $6 | T1L-L | T1L-L | T1L-L | Timer 1 latch low |
| $7 | T1L-H | T1L-H | T1L-H | Timer 1 latch high |
| $8 | T2C-L | T2C-L | T2L-L | Timer 2 counter/latch low |
| $9 | T2C-H | T2C-H | T2C-H | Timer 2 counter high |
| $A | SR | SR | SR | Shift register |
| $B | ACR | ACR | ACR | Auxiliary control |
| $C | PCR | PCR | PCR | Peripheral control |
| $D | IFR | IFR | IFR | Interrupt flag register |
| $E | IER | IER | IER | Interrupt enable register |
| $F | ORA/IRA | IRA | ORA | Port A (no handshake) |

### Absolute Addresses

| Register | VIA1 | VIA2 |
| ---------- | ------ | ------ |
| ORB/IRB | $7FC0 | $7FE0 |
| ORA/IRA | $7FC1 | $7FE1 |
| DDRB | $7FC2 | $7FE2 |
| DDRA | $7FC3 | $7FE3 |
| T1C-L | $7FC4 | $7FE4 |
| T1C-H | $7FC5 | $7FE5 |
| T1L-L | $7FC6 | $7FE6 |
| T1L-H | $7FC7 | $7FE7 |
| T2C-L | $7FC8 | $7FE8 |
| T2C-H | $7FC9 | $7FE9 |
| SR | $7FCA | $7FEA |
| ACR | $7FCB | $7FEB |
| PCR | $7FCC | $7FEC |
| IFR | $7FCD | $7FED |
| IER | $7FCE | $7FEE |
| ORA (NH) | $7FCF | $7FEF |

---

## Port A and Port B

### What Are Ports?

Each port is an **8-bit bidirectional I/O interface**. Each bit can be independently configured as input or output.

```text
Port A:                         Port B:
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ PA7 │ PA6 │ PA5 │ PA4 │ PA3 │ PA2 │ PA1 │ PA0 │
└──┬──┴──┬──┴──┬──┴──┬──┴──┬──┴──┬──┴──┬──┴──┬──┘
   │     │     │     │     │     │     │     │
   ▼     ▼     ▼     ▼     ▼     ▼     ▼     ▼
  Pin   Pin   Pin   Pin   Pin   Pin   Pin   Pin
```

### Reading and Writing Ports

To read or write port data:

```asm
; Read from Port A
        lda     VIA1_IRA        ; Read Port A input

; Write to Port B
        lda     #$55            ; Value to output
        sta     VIA1_ORB        ; Write to Port B output
```

**Important:** The registers have different names for read vs write:

| Operation | Port A | Port B |
| --------- | ------ | ------ |
| Read | IRA (Input Register A) | IRB (Input Register B) |
| Write | ORA (Output Register A) | ORB (Output Register B) |

But they share the same address! Reading gives you input, writing sets output.

---

## Data Direction Registers (DDR)

### How DDR Works

The **Data Direction Register** controls whether each pin is an input or output:

- **Bit = 0** → That pin is an **INPUT**
- **Bit = 1** → That pin is an **OUTPUT**

```text
DDRA Example:

DDRA = %11110000

PA7 ─► Output  ◄─ bit 7 = 1
PA6 ─► Output  ◄─ bit 6 = 1
PA5 ─► Output  ◄─ bit 5 = 1
PA4 ─► Output  ◄─ bit 4 = 1
PA3 ◄─ Input   ◄─ bit 3 = 0
PA2 ◄─ Input   ◄─ bit 2 = 0
PA1 ◄─ Input   ◄─ bit 1 = 0
PA0 ◄─ Input   ◄─ bit 0 = 0
```

### Code Examples

```asm
; Set all Port A pins as outputs
        lda     #$FF            ; All bits = 1
        sta     VIA1_DDRA       ; All outputs

; Set all Port B pins as inputs
        lda     #$00            ; All bits = 0
        sta     VIA1_DDRB       ; All inputs

; Mixed: PB0-PB3 output, PB4-PB7 input
        lda     #$0F            ; %00001111
        sta     VIA1_DDRB
```

### VIA2 USB Example

On VIA2, Port A connects to the FT245RL data bus (bidirectional) and Port B has control signals:

```asm
; USB receive setup: Port A = input for reading data
        lda     #$00            ; All inputs
        sta     VIA2_DDRA

; USB send setup: Port A = output for writing data
        lda     #$FF            ; All outputs
        sta     VIA2_DDRA

; Port B: bits 0-1 input (status), bits 2-3 output (control)
        lda     #$0C            ; %00001100
        sta     VIA2_DDRB
```

---

## Timer 1 and Timer 2

### What Are Timers?

The VIA has two countdown timers that can generate precise delays or periodic interrupts.

```text
Timer Countdown:

   Start value    Counting...         Zero!
   ┌────────┐     ┌────────┐         ┌────────┐
   │ $FFFF  │ ──► │ $8000  │ ──► ... │ $0000  │ ──► IRQ!
   └────────┘     └────────┘         └────────┘
       ▲              │                  │
       │              ▼                  ▼
   Load value    Decrement         Generate interrupt
                 each φ2            (optional)
```

### Timer 1 Features

Timer 1 is the more versatile timer:

| Mode | Description |
| ---- | ----------- |
| One-shot | Count down once, generate IRQ |
| Free-running | Auto-reload and count down repeatedly |
| PB7 output | Can toggle PB7 on each timeout |

### Timer 1 Registers

| Register | Address | Purpose |
| -------- | ------- | ------- |
| T1C-L | $04 | Counter low byte (read/write) |
| T1C-H | $05 | Counter high byte (starts timer on write) |
| T1L-L | $06 | Latch low byte |
| T1L-H | $07 | Latch high byte |

### Using Timer 1

```asm
;===============================================================================
; Start a one-shot timer (no interrupt)
;===============================================================================
        ; Disable Timer 1 interrupt
        lda     #VIA_IER_T1     ; $40
        sta     VIA1_IER        ; Clear T1 enable (bit 7 = 0)
        
        ; Set timer value: $4000 = 16384 cycles
        lda     #$00
        sta     VIA1_T1L-L      ; Low byte to latch
        lda     #$40
        sta     VIA1_T1C-H      ; High byte to counter (starts timer!)
        
        ; Wait for timer to reach 0
@wait:  lda     VIA1_IFR        ; Read interrupt flags
        and     #VIA_IFR_T1     ; Check Timer 1 flag
        beq     @wait           ; Loop until set
        
        ; Timer expired! Flag is cleared by reading T1C-L
        lda     VIA1_T1C-L      ; Clear the flag
```

### Timer 2 Features

Timer 2 is simpler:

| Mode | Description |
| ---- | ----------- |
| One-shot | Count down once from T2C-H/T2C-L |
| Pulse counting | Count pulses on PB6 |

Timer 2 has no latch registers - just the counter.

### Quick Delay Example

```asm
;===============================================================================
; DELAY_MS - Delay approximately A milliseconds (at 8MHz)
;-------------------------------------------------------------------------------
; Input: A = number of milliseconds (1-255)
;===============================================================================
DELAY_MS:
        sta     TEMP            ; Save count
@outer: lda     #$E8            ; Low byte: 1000 cycles per ms
        sta     VIA1_T2C-L
        lda     #$03            ; High byte: $03E8 = 1000
        sta     VIA1_T2C-H      ; Start timer
        
@wait:  lda     VIA1_IFR        ; Check Timer 2 flag
        and     #VIA_IFR_T2     ; $20
        beq     @wait           ; Wait for timeout
        
        lda     VIA1_T2C-L      ; Clear flag
        dec     TEMP            ; Next millisecond
        bne     @outer
        rts
```

---

## The Shift Register

### What Is It?

The Shift Register (SR) is an 8-bit register that can shift data in or out, one bit at a time. It's useful for:

- Serial communication (SPI-like)
- Generating pulse trains
- Reading serial input devices

```text
Shift Out (MSB first):

SR: [7][6][5][4][3][2][1][0]
         ↓
    ┌────┴────┐
    │  CB2    │ ──► Serial data out
    └─────────┘
         ↑
    CB1 clock
```

### SR Control (via ACR)

The Auxiliary Control Register (ACR) bits 2-4 control shift register mode:

| ACR Bits 4-2 | Mode |
| ------------ | ---- |
| 000 | Disabled |
| 001 | Shift in under T2 control |
| 010 | Shift in under φ2 control |
| 011 | Shift in under CB1 control |
| 100 | Shift out free-running (T2) |
| 101 | Shift out under T2 control |
| 110 | Shift out under φ2 control |
| 111 | Shift out under CB1 control |

---

## Auxiliary Control Register (ACR)

The ACR controls timer modes, shift register, and port latching:

```text
ACR Register ($0B):
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ Bit7│ Bit6│ Bit5│ Bit4│ Bit3│ Bit2│ Bit1│ Bit0│
├─────┴─────┼─────┼─────┴─────┴─────┼─────┼─────┤
│  T1 Mode  │ T2  │   Shift Reg     │ PA  │ PB  │
│           │Mode │     Mode        │Latch│Latch│
└───────────┴─────┴─────────────────┴─────┴─────┘
```

### ACR Bit Details

| Bits | Name | Values |
| ---- | ---- | ------ |
| 7-6 | T1 Control | 00=One-shot, 01=Free-run, 1x=PB7 output |
| 5 | T2 Control | 0=One-shot, 1=Count PB6 pulses |
| 4-2 | SR Control | See shift register modes above |
| 1 | PA Latch | 0=No latch, 1=Latch on CA1 |
| 0 | PB Latch | 0=No latch, 1=Latch on CB1 |

### Example: Configure Timer 1 for Free-Running

```asm
; Set Timer 1 to free-running mode (auto-reload)
        lda     VIA1_ACR
        and     #$3F            ; Clear bits 7-6
        ora     #$40            ; Set to free-running (01)
        sta     VIA1_ACR
```

---

## Peripheral Control Register (PCR)

The PCR controls the CA1, CA2, CB1, and CB2 handshake lines:

```text
PCR Register ($0C):
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│ Bit7│ Bit6│ Bit5│ Bit4│ Bit3│ Bit2│ Bit1│ Bit0│
├─────┴─────┴─────┼─────┼─────┴─────┴─────┼─────┤
│   CB2 Control   │ CB1 │   CA2 Control   │ CA1 │
│                 │Edge │                 │Edge │
└─────────────────┴─────┴─────────────────┴─────┘
```

### CA1 and CB1 Edge Selection

| Bit | Value | Effect |
| --- | ----- | ------ |
| Bit 0 (CA1) | 0 | Negative edge triggers |
| Bit 0 (CA1) | 1 | Positive edge triggers |
| Bit 4 (CB1) | 0 | Negative edge triggers |
| Bit 4 (CB1) | 1 | Positive edge triggers |

### ROM Banking on VIA2

On the W65C02SXB, CA1 and CB1 on VIA2 control ROM bank selection:

```text
VIA2 PCR and ROM Banking:

PCR Bit 0 (CA1C) ──► Flash A15
PCR Bit 4 (CB1C) ──► Flash A16

Bank Selection:
┌───────┬───────┬──────┐
│ CB1C  │ CA1C  │ Bank │
│(Bit 4)│(Bit 0)│      │
├───────┼───────┼──────┤
│   0   │   0   │  0   │
│   0   │   1   │  1   │
│   1   │   0   │  2   │
│   1   │   1   │  3   │ ◄── Default (WDC firmware)
└───────┴───────┴──────┘
```

```asm
; Switch to Bank 2 (preserve other PCR bits)
        lda     VIA2_PCR
        and     #$EE            ; Clear bits 0 and 4
        ora     #$10            ; Set bit 4 (CB1C=1, CA1C=0)
        sta     VIA2_PCR
```

### CA2 and CB2 Modes

CA2 and CB2 have more complex modes:

| Bits 7-5 / 3-1 | Mode |
| -------------- | ---- |
| 000 | Input, negative edge sets flag |
| 001 | Input, negative edge sets flag (independent) |
| 010 | Input, positive edge sets flag |
| 011 | Input, positive edge sets flag (independent) |
| 100 | Handshake output |
| 101 | Pulse output |
| 110 | Manual output low |
| 111 | Manual output high |

---

## Interrupt System

### How VIA Interrupts Work

The VIA can generate an IRQ from multiple sources. Two registers control this:

- **IFR** (Interrupt Flag Register) - Shows which events occurred
- **IER** (Interrupt Enable Register) - Controls which events trigger IRQ

```text
Interrupt Flow:

┌─────────────────────────────────────────────────────┐
│                    VIA Chip                          │
│                                                      │
│  Event Occurs     IFR Set?      IER Enabled?        │
│       │              │               │              │
│       ▼              ▼               ▼              │
│   ┌───────┐      ┌───────┐      ┌───────┐          │
│   │Timer 1│ ───► │IFR.6=1│ AND  │IER.6  │ ───┐     │
│   └───────┘      └───────┘      └───────┘    │     │
│   ┌───────┐      ┌───────┐      ┌───────┐    │     │
│   │Timer 2│ ───► │IFR.5=1│ AND  │IER.5  │ ───┤     │
│   └───────┘      └───────┘      └───────┘    │     │
│   ┌───────┐      ┌───────┐      ┌───────┐    │     │
│   │  CB1  │ ───► │IFR.4=1│ AND  │IER.4  │ ───┤     │
│   └───────┘      └───────┘      └───────┘    │     │
│        ...           ...            ...      │     │
│                                              ▼     │
│                                         ┌───────┐ │
│                                         │ IRQ   │──┼──► To CPU
│                                         │IFR.7=1│ │
│                                         └───────┘ │
└─────────────────────────────────────────────────────┘
```

### IFR Bits (Interrupt Flag Register)

| Bit | Name | Source |
| --- | ---- | ------ |
| 7 | IRQ | Set if any enabled interrupt is active |
| 6 | T1 | Timer 1 timeout |
| 5 | T2 | Timer 2 timeout |
| 4 | CB1 | CB1 active edge |
| 3 | CB2 | CB2 active edge |
| 2 | SR | Shift register complete |
| 1 | CA1 | CA1 active edge |
| 0 | CA2 | CA2 active edge |

### IER Bits (Interrupt Enable Register)

Same bit positions as IFR, but **bit 7 is special**:

| Bit 7 | Effect on Write |
| ----- | --------------- |
| 0 | Clear the bits that are 1 in bits 6-0 |
| 1 | Set the bits that are 1 in bits 6-0 |

### Enabling/Disabling Interrupts

```asm
; Enable Timer 1 interrupt
        lda     #$C0            ; Bit 7=1 (set mode), Bit 6=1 (T1)
        sta     VIA1_IER

; Disable Timer 1 interrupt
        lda     #$40            ; Bit 7=0 (clear mode), Bit 6=1 (T1)
        sta     VIA1_IER

; Enable multiple: Timer 1 and CA1
        lda     #$C2            ; %11000010 = set T1 and CA1
        sta     VIA1_IER
```

### Checking and Clearing Flags

```asm
; Check if Timer 1 caused interrupt
        lda     VIA1_IFR
        and     #$40            ; Test bit 6
        beq     @not_timer1     ; Branch if not Timer 1

; Clear Timer 1 flag (read T1C-L)
        lda     VIA1_T1C-L      ; This clears the T1 flag

; Clear CA1/CA2 flags (read/write Port A)
        lda     VIA1_IRA        ; Clears CA1 and CA2 flags

; Clear CB1/CB2 flags (read/write Port B)
        lda     VIA1_IRB        ; Clears CB1 and CB2 flags
```

---

## VIA1 on the W65C02SXB

VIA1 is available for general purpose I/O:

```text
VIA1 Connections:
┌────────────────────────────────────────────────────┐
│                       VIA1                          │
│                                                     │
│  Port A (PA0-PA7) ──────────────► Expansion header │
│  Port B (PB0-PB7) ──────────────► Expansion header │
│                                                     │
│  CA1, CA2 ──────────────────────► Expansion header │
│  CB1, CB2 ──────────────────────► Expansion header │
│                                                     │
│  Address: $7FC0-$7FCF                              │
└────────────────────────────────────────────────────┘
```

VIA1 is free for your own projects! You can:

- Connect LEDs, buttons, switches
- Interface with external hardware
- Generate timing signals
- Create serial protocols

---

## VIA2 on the W65C02SXB

VIA2 is dedicated to system functions:

```text
VIA2 Connections:
┌────────────────────────────────────────────────────┐
│                       VIA2                          │
│                                                     │
│  Port A ◄─────────────────────── FT245RL D0-D7    │
│         (USB FIFO data bus)                        │
│                                                     │
│  PB0 ◄──────────────────────── FT245RL TXE#       │
│  PB1 ◄──────────────────────── FT245RL RXF#       │
│  PB2 ──────────────────────────► FT245RL WR       │
│  PB3 ──────────────────────────► FT245RL RD#      │
│                                                     │
│  CA1 (via PCR bit 0) ──────────► Flash A15        │
│  CB1 (via PCR bit 4) ──────────► Flash A16        │
│                                                     │
│  Address: $7FE0-$7FEF                              │
└────────────────────────────────────────────────────┘
```

### VIA2 Register Summary

| Address | Register | Purpose on SXB |
| ------- | -------- | -------------- |
| $7FE0 | ORB/IRB | USB control signals |
| $7FE1 | ORA/IRA | USB data bus |
| $7FE2 | DDRB | USB control direction |
| $7FE3 | DDRA | USB data direction |
| $7FEC | PCR | ROM bank selection |

---

## Practical Examples

### Example 1: Blinking an LED on VIA1

```asm
;===============================================================================
; Blink an LED connected to VIA1 PA0
;===============================================================================
BLINK_LED:
        ; Configure PA0 as output
        lda     VIA1_DDRA
        ora     #$01            ; Set bit 0
        sta     VIA1_DDRA
        
@loop:  ; Turn LED on
        lda     VIA1_ORA
        ora     #$01            ; Set bit 0 high
        sta     VIA1_ORA
        
        jsr     DELAY_500MS     ; Wait
        
        ; Turn LED off
        lda     VIA1_ORA
        and     #$FE            ; Clear bit 0
        sta     VIA1_ORA
        
        jsr     DELAY_500MS     ; Wait
        
        jmp     @loop           ; Repeat forever
```

### Example 2: Reading a Button on VIA1

```asm
;===============================================================================
; Read a button connected to VIA1 PB7 (active low)
;===============================================================================
READ_BUTTON:
        ; Configure PB7 as input
        lda     VIA1_DDRB
        and     #$7F            ; Clear bit 7
        sta     VIA1_DDRB
        
        ; Read button state
        lda     VIA1_IRB        ; Read Port B
        and     #$80            ; Mask bit 7
        bne     @not_pressed    ; High = not pressed
        
        ; Button is pressed!
        lda     #$01            ; Return 1
        rts
        
@not_pressed:
        lda     #$00            ; Return 0
        rts
```

### Example 3: Simple Timer Wait

```asm
;===============================================================================
; Wait for approximately 1 second using Timer 1 (at 8MHz)
; 8,000,000 cycles = need multiple timer runs
;===============================================================================
WAIT_ONE_SECOND:
        ldx     #125            ; 125 × 64000 cycles ≈ 8,000,000
        
@outer: ; Set timer to 64000 ($FA00)
        lda     #$00
        sta     VIA1_T1L-L
        lda     #$FA
        sta     VIA1_T1C-H      ; Start countdown
        
@wait:  lda     VIA1_IFR
        and     #$40            ; Timer 1 flag?
        beq     @wait
        
        lda     VIA1_T1C-L      ; Clear flag
        dex
        bne     @outer
        rts
```

### Example 4: 8×8 Button Matrix with CA1 Positive-Edge Interrupt (No CPU Scan Loop)

You can absolutely trigger an interrupt when **CA1 becomes high** (positive edge). The important detail is this:

- An **8×8 matrix** still needs *some kind* of **scanning** to identify *which* of the 64 switches is down.
- The trick is: you can move that scanning out of the CPU and into hardware (your 7493 counters), so the CPU does **not** need to run a scan loop.

This example assumes:

- Your external logic is already cycling through matrix positions.
- A **74x238 (3-to-8 decoder)** is used to select the active row.
- A **74x151 (8-to-1 multiplexer)** is used to select which column is being observed.
- The **74x151 Y output goes high** when the *currently selected* (row, column) key is pressed.

#### Hardware Setup (Concept)

```text
Hardware Components:
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  8×8 Button Matrix with row/column selection logic:              │
│    Row select: 74x238 (decoder) ◄── row counter bits             │
│    Col select: 74x151 (mux)     ◄── column counter bits          │
│                                     Y output (pin 5) ─────► CA1  │
│                                                                  │
│  Two 7493 Counters (3-bit each):                                 │
│    Counter 1 (Q0-Q2) ─────────► PA0, PA1, PA2  (row bits)        │
│    Counter 2 (Q0-Q2) ─────────► PA3, PA4, PA5  (column bits)     │
│                                                                  │
│  Modifier keys wired as inputs (example):                        │
│    PA6 ◄─────────────────────── SHIFT key (input)                │
│    PA7 ◄─────────────────────── CONTROL key (input)              │
│                                                                  │
│  Scan clock source (choose one):                                 │
│    Option A: External oscillator → 7493 clock                    │
│    Option B: VIA Timer 1 PB7 output → 7493 clock                 │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
When a button is pressed at the currently selected position:
        - 74x151 Y goes HIGH
  - CA1 sees a rising edge → IRQ
  - VIA can latch Port A on CA1, so the CPU reads a stable row/col
```

#### Key Idea: Latch Port A on CA1

If the counters are running continuously, PA0-PA5 can change while the CPU is responding to the interrupt.

To make this robust, enable **Port A latching** (ACR bit 1). Then, on the CA1 rising edge, the VIA snapshots Port A into an internal latch.

In other words: even if the counters move on a moment later, your interrupt service routine will still read the row/column value that was present at the exact instant CA1 went high.

#### Complete Code Example

```asm
;===============================================================================
; 8×8 BUTTON MATRIX - CA1 rising edge interrupt + Port A latch
;===============================================================================
;
; Assumptions:
; - PA0-PA5 are wired to the current scan position (row/col counters).
; - CA1 receives a pulse that goes HIGH when the current position is pressed.
; - Scanning is performed by external hardware (or by VIA Timer 1 PB7 output).
;
; ZP / RAM variables (example addresses)
BUTTON_STATE    = $20           ; 0-63, $FF = none
BUTTON_ROW      = $21           ; 0-7
BUTTON_COL      = $22           ; 0-7
BUTTON_MODS     = $23           ; Modifier bits captured from Port A (PA6/PA7)

;===============================================================================
; BUTTON_INIT - Configure VIA1 for CA1 rising-edge interrupts
;===============================================================================
BUTTON_INIT:
        ; Port A is all inputs in this wiring:
        ; - PA0-PA2: row counter bits
        ; - PA3-PA5: column counter bits
        ; - PA6: SHIFT key
        ; - PA7: CONTROL key
        lda     #$00
        sta     VIA1_DDRA

        ; Enable Port A latching on CA1 (ACR bit 1 = 1)
        lda     VIA1_ACR
        ora     #$02                    ; Set PA latch enable
        sta     VIA1_ACR

        ; Configure CA1 for POSITIVE edge triggering (rising edge)
        lda     VIA1_PCR
        ora     #$01                    ; Set bit 0: CA1 positive edge
        sta     VIA1_PCR

        ; Clear any pending CA1 interrupt (read Port A input register)
        lda     VIA1_IRA

        ; Enable CA1 interrupt in IER (bit 7=1 means “set enables”)
        lda     #$82                    ; %10000010
        sta     VIA1_IER

        ; Initialize state
        lda     #$FF
        sta     BUTTON_STATE
        rts

;===============================================================================
; CA1_INTERRUPT_HANDLER - Capture which button was pressed
;===============================================================================
; Reads latched PA0-PA5 (row/col) and stores decoded values.
;===============================================================================
CA1_INTERRUPT_HANDLER:
        ; Reading IRA returns the latched Port A value (when latching enabled)
        ; and clears the CA1 interrupt flag.
        lda     VIA1_IRA
        pha

        ; Capture modifier keys from PA6/PA7.
        ; Note: if your SHIFT/CONTROL keys are wired active-low, invert
        ; these tests (e.g., by EOR #$C0 before masking).
        and     #$C0                    ; Keep PA6/PA7
        sta     BUTTON_MODS

        ; Restore full latched value and keep only PA0-PA5 for row/column decode.
        pla
        and     #$3F

        ; Save button number 0-63
        sta     BUTTON_STATE

        ; Row = bits 0-2
        pha
        and     #$07
        sta     BUTTON_ROW

        ; Column = bits 3-5
        pla
        lsr
        lsr
        lsr
        sta     BUTTON_COL

        rts

;===============================================================================
; IRQ_HANDLER (excerpt) - call CA1 handler when needed
;===============================================================================
IRQ_HANDLER:
        pha
        phx
        phy

        lda     VIA1_IFR
        and     #$02                    ; CA1 flag
        beq     @not_ca1

        jsr     CA1_INTERRUPT_HANDLER

@not_ca1:
        ply
        plx
        pla
        rti
```

#### Optional: Let the VIA generate the scan clock (still no CPU scan loop)

If you don’t want an external oscillator, you can use **VIA Timer 1 PB7 output** as a hardware clock source for your 7493 counters.

That way:

- the counters keep scanning automatically,
- the CPU does not run `BUTTON_SCAN`,
- CA1 interrupt still captures the row/column instantly.

```asm
;===============================================================================
; SCAN_CLOCK_INIT - Timer 1 free-running with PB7 output
;===============================================================================
; Wire PB7 to the 7493 clock input.
;
; Note: PB7 output mode is controlled by VIA1_ACR bits 7-6.
;===============================================================================
SCAN_CLOCK_INIT:
        ; Make PB7 an output (Port B DDR bit 7)
        lda     VIA1_DDRB
        ora     #$80
        sta     VIA1_DDRB

        ; Timer 1 free-running + PB7 output (set bits 7-6 to 11)
        lda     VIA1_ACR
        and     #$3F
        ora     #$C0
        sta     VIA1_ACR

        ; Load Timer 1 latch/counter to set scan speed.
        ; (Value depends on your φ2 clock; adjust experimentally.)
        lda     #$00
        sta     VIA1_T1L-L
        lda     #$20
        sta     VIA1_T1C-H              ; Starts Timer 1
        rts
```

#### Is it possible with “no scan” at all?

If “no scan” means **nothing is cycling through positions** (no counter clock, no row/column stepping), then a matrix can’t tell you *which* button is pressed using only 6 position bits — because multiple buttons share the same wires.

But if “no scan” means **the CPU isn’t scanning**, then yes: let your 7493 counters (or the VIA timer) do the scanning continuously, and use CA1 rising-edge IRQ + Port A latch to capture the exact position.

---

## Common Pitfalls

### Pitfall 1: Forgetting DDR Setup

```asm
; WRONG - Port A is input by default!
        lda     #$55
        sta     VIA1_ORA        ; Nothing happens on pins!

; CORRECT - Set direction first
        lda     #$FF
        sta     VIA1_DDRA       ; All outputs
        lda     #$55
        sta     VIA1_ORA        ; Now it works!
```

### Pitfall 2: IER Set/Clear Mode

```asm
; WRONG - This CLEARS Timer 1 enable!
        lda     #$40            ; Bit 7 = 0 means "clear"
        sta     VIA1_IER

; CORRECT - To enable, set bit 7
        lda     #$C0            ; Bit 7 = 1 means "set"
        sta     VIA1_IER
```

### Pitfall 3: Not Clearing Interrupt Flags

```asm
; WRONG - Checking IFR but not clearing it
@isr:   lda     VIA1_IFR
        and     #$40
        beq     @done
        ; Handle Timer 1...
        ; Forgot to clear flag! IRQ fires again immediately!
@done:  rti

; CORRECT - Clear the flag
@isr:   lda     VIA1_IFR
        and     #$40
        beq     @done
        lda     VIA1_T1C-L      ; Clear T1 flag by reading counter
        ; Handle Timer 1...
@done:  rti
```

---

## Summary

Key points about the W65C22 VIA:

| Feature | Description |
| ------- | ----------- |
| **Ports** | Two 8-bit bidirectional I/O ports (A and B) |
| **DDR** | Each pin individually configurable input/output |
| **Timer 1** | 16-bit, one-shot or free-running, optional PB7 output |
| **Timer 2** | 16-bit, one-shot or pulse counting |
| **Shift Register** | 8-bit serial in/out |
| **PCR** | Controls CA1, CA2, CB1, CB2 modes |
| **ACR** | Controls timer and SR modes |
| **Interrupts** | 7 sources, individually maskable |

---

## Hands-On Exercises

### Exercise 1: DDR Calculation

You want PA0-PA3 as outputs and PA4-PA7 as inputs. What value should you write to DDRA?

### Exercise 2: Timer Value

At 8MHz, how many timer counts equal 10 milliseconds?

### Exercise 3: IER Configuration

Write the code to enable Timer 1 and CA1 interrupts, and disable all others.

---

**Answers:**

**Exercise 1:**

```text
PA0-PA3 = outputs = bits 0-3 = 1
PA4-PA7 = inputs = bits 4-7 = 0

DDRA = %00001111 = $0F
```

**Exercise 2:**

```text
8MHz = 8,000,000 cycles per second
10ms = 0.01 seconds

8,000,000 × 0.01 = 80,000 cycles

But timers are 16-bit max ($FFFF = 65,535)!
So use two runs of 40,000 ($9C40) each.
```

**Exercise 3:**

```asm
; First, disable all interrupts
        lda     #$7F            ; Clear all (bit 7=0)
        sta     VIA1_IER

; Then enable Timer 1 ($40) and CA1 ($02)
        lda     #$C2            ; Set mode, T1 + CA1
        sta     VIA1_IER        ; %11000010
```

---

## Next Steps

- [USB FIFO Interface](usb-fifo.md) - How VIA2 communicates with USB
- [ROM Banking](rom-banking.md) - Using VIA2 PCR for bank switching
- [Interrupt Flow](../architecture/interrupt-flow.md) - System interrupt handling

---

📚 **Related Documentation:**

- [W65C22 Datasheet](../../datasheets/w65c22.pdf) - Official VIA documentation
- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [w65c22.inc](../../src/inc/w65c22.inc) - Register definitions
