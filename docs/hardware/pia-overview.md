# W65C21 PIA Overview

## Introduction

The **W65C21 PIA** (Peripheral Interface Adapter) provides simple parallel
I/O for the W65C02SXB. While the board primarily uses the more feature-rich
VIA chips, the PIA offers straightforward bidirectional ports with handshake
capabilities.

Think of the PIA as a simpler cousin of the VIA—it has fewer features but
is easier to understand and use for basic parallel I/O tasks.

```text
┌─────────────────────────────────────────────────────────────┐
│                     W65C21 PIA Block Diagram                 │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   ┌─────────────┐           ┌─────────────┐                  │
│   │   PORT A    │◄─────────►│  External   │                  │
│   │  8-bit I/O  │           │  Devices    │                  │
│   │   + CA1/CA2 │           │             │                  │
│   └─────────────┘           └─────────────┘                  │
│                                                              │
│   ┌─────────────┐           ┌─────────────┐                  │
│   │   PORT B    │◄─────────►│  External   │                  │
│   │  8-bit I/O  │           │  Devices    │                  │
│   │   + CB1/CB2 │           │             │                  │
│   └─────────────┘           └─────────────┘                  │
│                                                              │
│   ┌─────────────┐                                            │
│   │   Control   │    CRA controls Port A                     │
│   │  Registers  │    CRB controls Port B                     │
│   └─────────────┘                                            │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

On the W65C02SXB, **PIA1** is located at address **$7FA0-$7FAF**.

---

## Prerequisites

Before reading this guide, you should understand:

- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware appears as addresses
- [Addressing Modes](../concepts/addressing-modes.md) - How to access memory
- Basic binary and hexadecimal notation

---

## PIA vs VIA: Key Differences

| Feature         | PIA (W65C21)     | VIA (W65C22)     |
| --------------- | ---------------- | ---------------- |
| I/O Ports       | 2 × 8-bit        | 2 × 8-bit        |
| Timers          | None             | 2 timers         |
| Shift Register  | No               | Yes              |
| Handshake Lines | CA1/CA2, CB1/CB2 | CA1/CA2, CB1/CB2 |
| Register Count  | 4                | 16               |
| Complexity      | Simple           | Feature-rich     |

The PIA is ideal when you just need basic parallel I/O without timers.

---

## Register Map

The PIA has only 4 register addresses, but clever design allows access to
6 different functions:

| Address | Register | Function                                         |
|---------|----------|--------------------------------------------------|
| $7FA0   | ORA/DDRA | Port A Data OR Direction (selected by CRA bit 2) |
| $7FA1   | CRA      | Control Register A                               |
| $7FA2   | ORB/DDRB | Port B Data OR Direction (selected by CRB bit 2) |
| $7FA3   | CRB      | Control Register B                               |

### The Register Selection Trick

The PIA uses a single address for two different registers:

```text
┌──────────────────────────────────────────────────────────────┐
│                 PIA Register Selection                       │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Address $7FA0 accesses:                                    │
│                                                              │
│   ┌─────────────────────┐                                    │
│   │ CRA bit 2 = 0       │──────►  DDRA (Data Direction)      │
│   └─────────────────────┘                                    │
│                                                              │
│   ┌─────────────────────┐                                    │
│   │ CRA bit 2 = 1       │──────►  ORA (Output Register)      │
│   └─────────────────────┘                                    │
│                                                              │
│   Same logic applies to $7FA2 with CRB bit 2                 │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

This saves address space but requires careful programming.

---

## Control Register (CRA/CRB)

The Control Registers configure interrupts and handshake behavior:

```text
┌──────────────────────────────────────────────────────────────┐
│              Control Register Bit Layout                     │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Bit:    7      6      5      4      3      2      1    0   │
│         ┌────┬──────┬─────────────┬──────┬─────────────┐     │
│         │IRQ1│ IRQ2 │  Cx2 Mode   │ DDR  │  Cx1 Mode   │     │
│         │Flag│ Flag │  (3 bits)   │Select│  (2 bits)   │     │
│         └────┴──────┴─────────────┴──────┴─────────────┘     │
│                                                              │
│   Bit 7 (IRQ1): Interrupt flag for Cx1 (read-only)           │
│   Bit 6 (IRQ2): Interrupt flag for Cx2 (read-only)           │
│   Bits 5-3:     Cx2 mode control                             │
│   Bit 2:        0=Select DDR, 1=Select Output Register       │
│   Bits 1-0:     Cx1 interrupt control                        │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### Bit 2: DDR/OR Selection

This is the most important bit to understand:

| CRA Bit 2 | $7FA0 Accesses | Purpose              |
|-----------|----------------|----------------------|
| 0         | DDRA           | Set pin directions   |
| 1         | ORA            | Read/write port data |

### Bits 1-0: Cx1 Interrupt Control

| Bit 1 | Bit 0 | Cx1 Behavior                              |
|-------|-------|-------------------------------------------|
| 0     | 0     | IRQ disabled, negative edge sets flag     |
| 0     | 1     | IRQ enabled, negative edge                |
| 1     | 0     | IRQ disabled, positive edge sets flag     |
| 1     | 1     | IRQ enabled, positive edge                |

### Bits 5-3: Cx2 Mode Control

| Bits 5-4-3 | Cx2 Function                       |
|------------|------------------------------------|
| 000        | Input, negative edge, IRQ disabled |
| 001        | Input, negative edge, IRQ enabled  |
| 010        | Input, positive edge, IRQ disabled |
| 011        | Input, positive edge, IRQ enabled  |
| 100        | Handshake output mode              |
| 101        | Pulse output mode                  |
| 110        | Manual output: LOW                 |
| 111        | Manual output: HIGH                |

---

## Configuring a Port

Here's the complete sequence to configure a PIA port:

### Step 1: Select DDR (Data Direction Register)

```asm
;===============================================================================
; Step 1: Select DDR by clearing bit 2 of Control Register
;===============================================================================
        LDA PIA1_CRA            ; Read current CRA
        AND #%11111011          ; Clear bit 2
        STA PIA1_CRA            ; Now $7FA0 accesses DDRA
```

### Step 2: Set Pin Directions

```asm
;===============================================================================
; Step 2: Configure pin directions
;===============================================================================
; DDR bit = 0 → Input
; DDR bit = 1 → Output

        LDA #%11110000          ; Upper 4 bits output, lower 4 input
        STA PIA1_DDRA           ; Set Port A directions
```

### Step 3: Select Output Register

```asm
;===============================================================================
; Step 3: Select ORA by setting bit 2 of Control Register
;===============================================================================
        LDA PIA1_CRA            ; Read current CRA
        ORA #%00000100          ; Set bit 2
        STA PIA1_CRA            ; Now $7FA0 accesses ORA
```

### Step 4: Use the Port

```asm
;===============================================================================
; Step 4: Read or write port data
;===============================================================================
        LDA #$F0                ; Data to output
        STA PIA1_ORA            ; Write to output pins

        LDA PIA1_ORA            ; Read from input pins
        STA received_data       ; Store received data
```

---

## Complete Configuration Example

Here's a complete example that configures both ports:

```asm
;===============================================================================
; PIA_INIT - Initialize PIA1 ports
;===============================================================================
; Port A: All outputs
; Port B: All inputs
;===============================================================================

PIA_INIT:
        ; === Configure Port A as all outputs ===

        ; Select DDRA (clear CRA bit 2)
        LDA #$00                ; Start with all zeros
        STA PIA1_CRA            ; CRA = 0, selects DDRA

        ; Set all Port A pins as outputs
        LDA #$FF                ; All bits = 1 = output
        STA PIA1_DDRA

        ; Select ORA (set CRA bit 2)
        LDA #%00000100          ; Bit 2 = 1
        STA PIA1_CRA            ; Now $7FA0 accesses ORA


        ; === Configure Port B as all inputs ===

        ; Select DDRB (clear CRB bit 2)
        LDA #$00
        STA PIA1_CRB            ; CRB = 0, selects DDRB

        ; Set all Port B pins as inputs
        LDA #$00                ; All bits = 0 = input
        STA PIA1_DDRB

        ; Select ORB (set CRB bit 2)
        LDA #%00000100          ; Bit 2 = 1
        STA PIA1_CRB            ; Now $7FA2 accesses ORB

        RTS
```

---

## Reading and Writing Ports

### Writing to Output Pins

```asm
;===============================================================================
; Writing to PIA Port A (configured as output)
;===============================================================================

        ; Assuming Port A already configured as output
        LDA #$55                ; Pattern: 01010101
        STA PIA1_ORA            ; Output to Port A pins

        LDA #$AA                ; Pattern: 10101010
        STA PIA1_ORA            ; Different pattern
```

### Reading from Input Pins

```asm
;===============================================================================
; Reading from PIA Port B (configured as input)
;===============================================================================

        ; Assuming Port B already configured as input
        LDA PIA1_ORB            ; Read Port B pins
        STA input_value         ; Store the value

        ; Check specific bit
        LDA PIA1_ORB
        AND #%00000001          ; Isolate bit 0
        BEQ bit_is_zero
        ; Bit 0 is high
bit_is_zero:
        ; Bit 0 is low
```

---

## Handshake Lines: CA1, CA2, CB1, CB2

Each port has two handshake lines for synchronized data transfer:

```text
┌─────────────────────────────────────────────────────────────┐
│                 PIA Handshake Lines                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   Port A:                                                    │
│     CA1 - Input only, can trigger IRQ                        │
│     CA2 - Input or Output, configurable via CRA              │
│                                                              │
│   Port B:                                                    │
│     CB1 - Input only, can trigger IRQ                        │
│     CB2 - Input or Output, configurable via CRB              │
│                                                              │
│   Typical handshake:                                         │
│                                                              │
│   Device ────CA1────► PIA     "Data ready"                   │
│   Device ◄───CA2──── PIA      "Data acknowledged"            │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Handshake Output Mode

When CRA bits 5-3 = 100, CA2 operates in handshake mode:

```asm
;===============================================================================
; Handshake Output Example
;===============================================================================
; CA2 goes LOW on read of ORA, HIGH on CA1 active edge

        ; Configure for handshake mode
        LDA #%00100100          ; CA2 handshake (100), DDR select = 1
        STA PIA1_CRA

        ; Reading ORA automatically pulses CA2
        LDA PIA1_ORA            ; CA2 goes LOW
        ; CA2 returns HIGH when CA1 sees active edge
```

---

## Interrupt Handling

The PIA can generate IRQ interrupts from CA1, CA2, CB1, and CB2:

### Checking Interrupt Source

```asm
;===============================================================================
; PIA Interrupt Handler
;===============================================================================

PIA_IRQ_HANDLER:
        ; Check Port A interrupts
        LDA PIA1_CRA            ; Read Control Register A
        BMI @ca1_interrupt      ; Bit 7 set = CA1 caused IRQ
        ASL                     ; Shift bit 6 to bit 7
        BMI @ca2_interrupt      ; Bit 6 set = CA2 caused IRQ

        ; Check Port B interrupts
        LDA PIA1_CRB
        BMI @cb1_interrupt      ; Bit 7 set = CB1 caused IRQ
        ASL
        BMI @cb2_interrupt      ; Bit 6 set = CB2 caused IRQ

        RTI

@ca1_interrupt:
        ; Handle CA1 interrupt
        LDA PIA1_ORA            ; Reading ORA clears CA1 flag
        ; ... process data ...
        RTI

@ca2_interrupt:
        ; Handle CA2 interrupt
        LDA PIA1_ORA            ; Reading ORA clears CA2 flag
        ; ... process ...
        RTI

@cb1_interrupt:
        ; Handle CB1 interrupt
        LDA PIA1_ORB            ; Reading ORB clears CB1 flag
        RTI

@cb2_interrupt:
        ; Handle CB2 interrupt
        LDA PIA1_ORB            ; Reading ORB clears CB2 flag
        RTI
```

### Clearing Interrupt Flags

Interrupt flags are cleared by reading the corresponding data register:

| Flag            | Cleared By   |
|-----------------|--------------|
| CRA bit 7 (CA1) | Reading ORA  |
| CRA bit 6 (CA2) | Reading ORA  |
| CRB bit 7 (CB1) | Reading ORB  |
| CRB bit 6 (CB2) | Reading ORB  |

---

## PIA on the W65C02SXB

On the W65C02SXB board, PIA1 is available for user expansion:

```text
┌──────────────────────────────────────────────────────────────┐
│              PIA1 on W65C02SXB                               │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Base Address: $7FA0                                        │
│                                                              │
│   Available Registers:                                       │
│     $7FA0 - ORA/DDRA (Port A data/direction)                 │
│     $7FA1 - CRA (Control Register A)                         │
│     $7FA2 - ORB/DDRB (Port B data/direction)                 │
│     $7FA3 - CRB (Control Register B)                         │
│                                                              │
│   Symbolic Names (from w65c02sxb.inc):                       │
│     PIA1_ORA, PIA1_DDRA, PIA1_CRA                            │
│     PIA1_ORB, PIA1_DDRB, PIA1_CRB                            │
│                                                              │
│   Note: The WDC firmware does not use the PIA.               │
│         It's available for your own projects!                │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## Practical Example: Parallel Keyboard Interface

Here's how you might interface a simple 4×4 matrix keypad:

```asm
;===============================================================================
; KEYPAD_INIT - Initialize PIA for 4x4 keypad
;===============================================================================
; Port A bits 0-3: Row outputs
; Port A bits 4-7: Column inputs (directly or accent accent accent accent accent accent accent accent accent accent accent accent accent accent accent to Port B)

KEYPAD_INIT:
        ; Select DDRA
        LDA #$00
        STA PIA1_CRA

        ; Lower 4 bits output (rows), upper 4 bits input (columns)
        LDA #$0F
        STA PIA1_DDRA

        ; Select ORA
        LDA #%00000100
        STA PIA1_CRA

        RTS

;===============================================================================
; SCAN_KEYPAD - Scan for key press
;===============================================================================
; Returns: A = key code (0-15) or $FF if no key

SCAN_KEYPAD:
        LDX #$00                ; Row counter

@scan_row:
        ; Output row select (one bit low at a time)
        TXA
        EOR #$0F                ; Invert: row X = 0, others = 1
        STA PIA1_ORA

        ; Small delay for settling
        NOP
        NOP

        ; Read columns
        LDA PIA1_ORA
        AND #$F0                ; Isolate column bits
        CMP #$F0                ; All high = no key in this row
        BNE @key_found

        INX
        CPX #$04
        BNE @scan_row

        ; No key pressed
        LDA #$FF
        RTS

@key_found:
        ; Calculate key code from row (X) and column pattern (A)
        ; ... key decoding logic ...
        RTS
```

---

## Common Pitfalls

### Pitfall 1: Forgetting to Select DDR First

```asm
; ❌ WRONG: Writing to ORA when DDR is selected
        LDA #$00
        STA PIA1_CRA            ; This selects DDRA!
        LDA #$FF
        STA PIA1_ORA            ; Actually writes to DDRA, not ORA!

; ✅ CORRECT: Set DDR, then select ORA
        LDA #$00
        STA PIA1_CRA            ; Select DDRA
        LDA #$FF
        STA PIA1_DDRA           ; Set directions

        LDA #%00000100
        STA PIA1_CRA            ; NOW select ORA
        LDA #$55
        STA PIA1_ORA            ; Write data to port
```

### Pitfall 2: Not Clearing Interrupts

```asm
; ❌ WRONG: Checking flag but not clearing it
        LDA PIA1_CRA
        BMI @interrupt
        RTI
@interrupt:
        ; Handle interrupt...
        RTI                     ; Flag still set! IRQ fires again!

; ✅ CORRECT: Read data register to clear flag
@interrupt:
        LDA PIA1_ORA            ; This clears the CA1/CA2 flags
        ; Handle interrupt...
        RTI
```

### Pitfall 3: Using Wrong Symbolic Names

```asm
; The symbols PIA1_ORA and PIA1_DDRA point to the SAME address!
; The difference is which register is selected by CRA bit 2.

PIA1_ORA  = $7FA0               ; Same address
PIA1_DDRA = $7FA0               ; Same address!

; The names are for documentation - the hardware uses CRA bit 2 to select.
```

---

## Summary

| Concept         | Description                                        |
|-----------------|----------------------------------------------------|
| Base Address    | PIA1 at $7FA0 on W65C02SXB                         |
| Ports           | Two 8-bit ports (A and B)                          |
| Direction       | DDR: 0=input, 1=output                             |
| Register Select | CRA/CRB bit 2: 0=DDR, 1=OR                         |
| Handshake Lines | CA1/CA2 for Port A, CB1/CB2 for Port B             |
| Interrupts      | Flags in CRA/CRB bits 7-6, cleared by reading data |

### Configuration Checklist

1. Clear CRA bit 2 (select DDRA)
2. Write direction bits to DDRA
3. Set CRA bit 2 (select ORA)
4. Configure CRA bits for interrupts/handshake
5. Repeat for Port B with CRB

---

## Hands-On Exercises

### Exercise 1: Port Configuration

Write code to configure PIA1 Port A with bits 0-3 as outputs and bits 4-7
as inputs.

**Answer:**

```asm
        LDA #$00
        STA PIA1_CRA            ; Select DDRA
        LDA #$0F                ; Bits 0-3 = 1 (output), 4-7 = 0 (input)
        STA PIA1_DDRA           ; Set directions
        LDA #%00000100
        STA PIA1_CRA            ; Select ORA for data access
```

### Exercise 2: Reading Input with Mask

Write code to read only bit 7 of Port B and branch if it's high.

**Answer:**

```asm
        LDA PIA1_ORB            ; Read Port B
        AND #%10000000          ; Isolate bit 7
        BNE bit7_is_high        ; Branch if bit 7 = 1
        ; Bit 7 is low
bit7_is_high:
        ; Bit 7 is high
```

### Exercise 3: Toggle Output

Write code to toggle all bits of Port A (assuming already configured as
output).

**Answer:**

```asm
        LDA PIA1_ORA            ; Read current output latch
        EOR #$FF                ; Invert all bits
        STA PIA1_ORA            ; Write back
```

---

## Next Steps

Now that you understand the PIA, explore:

- [VIA Overview](via-overview.md) - The more feature-rich I/O chip
- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - General I/O concepts
- [ACIA Overview](acia-overview.md) - Serial communication chip

---

*The PIA: Simple parallel I/O for the 65C02!*
