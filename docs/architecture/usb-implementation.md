# Implementation Guide: USB FIFO Protocol in the Firmware

## Introduction

This guide explains **how the firmware implements USB communication** using the FT245RL USB FIFO chip. If you want to understand:

- How USB_RECEIVE_BYTE and USB_SEND_BYTE actually work
- Why the timing matters
- How to write your own USB routines
- How the protocol handles errors

...then this guide is for you!

## Prerequisites

You should already understand:
- [65C02 Registers and Addressing](../concepts/registers.md) - Especially A, X, Y
- [Memory-Mapped I/O](../concepts/memory-mapped-io.md) - How hardware is addressed
- [VIA (W65C22) Overview](../hardware/via-overview.md) - VIA ports and registers
- [USB FIFO Hardware](../hardware/usb-fifo.md) - What the FT245RL is and why it's used

**Code Location:** `src/usb.s` ($8476-$851E)

---

## Overview: USB in the Firmware

The firmware handles USB through these key routines in `src/usb.s`:

| Routine | Address | Purpose |
|---------|---------|---------|
| `HW_INIT_IO` | $8476 | Initialize VIA2 and FT245RL |
| `USB_RECEIVE_BYTE` | $84CB | Read one byte from FT245RL |
| `USB_SEND_BYTE` | $84F0 | Write one byte to FT245RL |
| `DELAY_SPIN` | $851E | Timing loop for delays |

---

## Part 1: Initialization (HW_INIT_IO)

### Purpose

When the firmware starts, it needs to initialize VIA2 (which connects to the FT245RL):
1. Set port directions (which pins are inputs vs outputs)
2. Configure control signals
3. Reset the FT245RL chip
4. Wait for it to become ready

### The Code

```asm
;===============================================================================
; HW_INIT_IO - Initialize VIA2 and FT245RL
;===============================================================================
; Location: $8476
;
; What does it do?
;   Sets up VIA2 Port A (data) and Port B (control) for USB communication.
;   Performs FT245RL reset sequence and waits for ready.
;===============================================================================
L8476:  lda     #$00            ; ACR = $00: Disable latching
        sta     $7FEB           ; Write to VIA2 ACR ($7FEB)
        
        lda     #$00            ; PCR = $00: All pins inactive
        sta     $7FEC           ; Write to VIA2 PCR ($7FEC)
        sta     $7E1C           ; Save PCR to shadow ($7E1C) for ROM banking
        
        lda     #$18            ; DDRB = $18 = %00011000
        sta     $7FE0           ; Set Port B direction (bits 3,4 output)
        
        lda     #$1C            ; DDRA = $1C = %00011100
        sta     $7FE2           ; Set Port A DDR
        sta     $7E1D           ; Save to shadow
        
        lda     #$00            ; DDRA = $00: All bits input
        sta     $7FE3           ; Write to VIA2 Port A DDR
        sta     $7E1E           ; Save to shadow
        
        ; Reset sequence: Toggle bit 4
        lda     $7FE0           ; Read Port B
        pha                     ; Save original value
        and     #$EF            ; Clear bit 4 (reset pulse)
        sta     $7FE0           ; Write back
        
        ldx     #$5D            ; Load delay counter (93)
        jsr     L851E           ; Call DELAY_SPIN (~30ms)
        
        pla                     ; Restore original Port B value
        sta     $7FE0           ; Release reset
        
        ; Wait for ready (RXF# bit 5 low)
        lda     #$20            ; Bit 5 mask
L84AC:  bit     $7FE0           ; Test Port B
        bne     L84AC           ; Loop until ready
        
        ; Check status
        lda     $7FE0           ; Read Port B
        and     #$40            ; Check bit 6
        beq     L851D           ; If clear, return
        rts                     ; Otherwise return
```

### Step-by-Step Explanation

#### Step 1: Initialize VIA2 Auxiliary Control Register (ACR)
```asm
lda     #$00            ; ACR = $00
sta     $7FEB           ; Write to VIA2 ACR ($7FEB)
```

**What is ACR?**
The Auxiliary Control Register controls timer modes, latching, and handshaking. Setting it to $00 disables all these features - we want simple port I/O.

#### Step 2: Initialize VIA2 Peripheral Control Register (PCR)
```asm
lda     #$00            ; PCR = $00
sta     $7FEC           ; Write to VIA2 PCR
sta     $7E1C           ; Save PCR to shadow RAM
```

**Why shadow RAM ($7E1C)?**
PCR controls ROM banking (bits CA1/CB1 select address lines A15/A16). We save it here so the firmware can restore the bank later if needed.

#### Step 3: Configure Port B (Control Signals)
```asm
lda     #$18            ; DDRB = $18 = %00011000
sta     $7FE0           ; Set Port B direction
```

**DDRB = $18 Meaning:**
```
Bit 7 6 5 4 3 2 1 0
    0 0 0 1 1 0 0 0
    │ │ │ │ │ │ │ └─ TXE# (input, 0 = not output)
    │ │ │ │ │ │ └─── RXF# (input)
    │ │ │ │ │ └───── WR (output, 1 = output)
    │ │ │ │ └─────── RD# (output)
```

Pins 2 and 3 (WR and RD#) are set to OUTPUT. Pins 0 and 1 (TXE# and RXF#) are INPUT.

#### Step 4: Reset FT245RL
```asm
lda     $7FE0           ; Read current Port B value
pha                     ; Save it
and     #$EF            ; Clear bit 4 (reset signal)
sta     $7FE0           ; Apply reset
; ... delay ...
pla                     ; Restore value
sta     $7FE0           ; Release reset
```

This is a **reset pulse**: We drive bit 4 LOW (assert reset), then HIGH (release reset). The chip resets during this pulse.

#### Step 5: Wait for FT245RL Ready
```asm
lda     #$20            ; Bit 5 mask
L84AC:  bit     $7FE0           ; Test Port B bit 5
        bne     L84AC           ; Loop while bit 5 = 1
```

We poll bit 5 until it goes LOW (indicating FT245RL is ready).

---

## Part 2: Receiving Bytes (USB_RECEIVE_BYTE)

### Purpose

When the firmware wants to read a byte from the host:

1. Poll RXF# (receive buffer full) until LOW (data available)
2. Assert RD# (read strobe) - tell FT245 to put data on the bus
3. Read the byte from Port A
4. Release RD# (set back to inactive)

### The Code

```asm
;===============================================================================
; USB_RECEIVE_BYTE - Read one byte from FT245RL
;===============================================================================
; Location: $84CB
;
; Inputs: None
; Outputs: A = byte received
; Modifies: A, X, Flags
;===============================================================================
L84CB:  lda     #$00            ; DDRA = $00: Set Port A to input
        sta     $7FE3           ; Write to VIA2 Port A DDR
        
        ; Wait for data available (RXF# = bit 1 low)
        lda     #$02            ; Bit 1 mask (RXF#)
L84D2:  bit     $7FE0           ; Test VIA2 Port B
        bne     L84D2           ; Loop if RXF# still high (no data)
        
        ; Data available - prepare read strobe
        lda     $7FE0           ; Read current Port B value
        ora     #$08            ; Set bit 3 (RD# = HIGH/inactive)
        tax                     ; Save in X
        and     #$F7            ; Clear bit 3 (RD# = LOW/active)
        sta     $7FE0           ; Assert RD# to FT245
        
        ; Wait for data setup time (FT245RL needs ~50ns)
        nop                     ; 2 cycles
        nop                     ; 2 cycles
        nop                     ; 2 cycles
        nop                     ; 2 cycles
        ; Total: 8 cycles = 2µs at 4MHz (safe margin)
        
        ; Read the byte
        lda     $7FE1           ; Read VIA2 Port A (the actual data)
        stx     $7FE0           ; Deassert RD# (restore HIGH)
        rts                     ; Return with byte in A
```

### Step-by-Step Explanation

#### Step 1: Set Port A to Input
```asm
lda     #$00            ; DDRA = $00
sta     $7FE3           ; Port A Data Direction Register
```

All bits = 0 means all pins are inputs. This prepares Port A to read the data bus from FT245RL.

#### Step 2: Poll for Data (RXF# Low)
```asm
lda     #$02            ; Bit 1 mask
L84D2:  bit     $7FE0           ; Test bit 1 of Port B
        bne     L84D2           ; Branch if non-zero (still waiting)
```

**How BIT works:**
- `BIT` performs an AND but only updates flags, doesn't change A
- `BNE` branches if the result was non-zero
- When RXF# goes LOW, bit 1 becomes 0, so `BNE` stops looping

**Wait, shouldn't we wait for RXF# to be LOW?**

Yes! But here's the trick: RXF# is "active low" (LOW means ready). In Port B register, if RXF# is LOW, the bit reads as 0. If HIGH, it reads as 1. So we wait for `bit` result to be zero.

#### Step 3: Prepare Read Strobe
```asm
lda     $7FE0           ; Read Port B
ora     #$08            ; Set bit 3 (RD# = HIGH first)
tax                     ; Save HIGH state in X
and     #$F7            ; Clear bit 3 (RD# = LOW)
sta     $7FE0           ; Write back - RD# is now LOW
```

**Why HIGH then LOW?**

The read strobe is a pulse:
1. First ensure RD# is HIGH (inactive)
2. Then pulse it LOW (active) to tell FT245 "give me data!"
3. Read the data
4. Release back to HIGH

#### Step 4: Wait for Setup Time
```asm
nop                     ; 2 cycles @ 4MHz = 500ns
nop                     ; 2 cycles
nop                     ; 2 cycles
nop                     ; 2 cycles
```

The FT245RL datasheet says it needs 50ns minimum to put data on the bus after RD# goes LOW. At 4MHz, each cycle is 250ns, so 8 cycles = 2µs - plenty of time.

#### Step 5: Read and Release
```asm
lda     $7FE1           ; Read Port A (the data byte)
stx     $7FE0           ; Release RD# to HIGH
rts                     ; Return with data in A
```

We read the data from Port A and immediately release RD# back to HIGH.

---

## Part 3: Sending Bytes (USB_SEND_BYTE)

### Purpose

When the firmware wants to send a byte to the host:

1. Set Port A to OUTPUT mode
2. Write the byte to Port A
3. Poll TXE# (transmit buffer empty) until LOW (space available)
4. Pulse WR (write strobe) to tell FT245 to accept the data
5. Set Port A back to INPUT

### The Code

```asm
;===============================================================================
; USB_SEND_BYTE - Write one byte to FT245RL
;===============================================================================
; Location: $84F0
;
; Inputs: A = byte to send
; Outputs: A = byte read back (verification)
; Modifies: A, X, Flags
;===============================================================================
L84F0:  ldx     #$00            ; DDRA = $00: Start with input
        stx     $7FE3           ; Write to Port A DDR
        sta     $7FE1           ; Write byte to Port A latch
        
        ; Wait for transmit buffer ready (TXE# = bit 0 low)
        lda     #$01            ; Bit 0 mask (TXE#)
L84FA:  bit     $7FE0           ; Test VIA2 Port B bit 0
        bne     L84FA           ; Loop if TXE# still high
        
        ; Buffer ready - prepare write strobe
        lda     $7FE0           ; Read current Port B value
        and     #$FB            ; Clear bit 2 (WR = LOW/inactive)
        tax                     ; Save LOW state in X
        ora     #$04            ; Set bit 2 (WR = HIGH/active)
        sta     $7FE0           ; WR high (setup phase)
        
        ; Configure Port A as output
        lda     #$FF            ; DDRA = $FF: All bits output
        sta     $7FE3           ; Write to Port A DDR
        
        ; Wait for data setup time
        nop                     ; 2 cycles
        nop                     ; 2 cycles
        
        ; Assert WR to latch data into FT245
        stx     $7FE0           ; WR low (write strobe)
        
        ; Verify and cleanup
        lda     $7FE1           ; Read Port A (verify data latched)
        ldx     #$00            ; DDRA = $00: Return to input
        stx     $7FE3           ; Write to Port A DDR
        rts                     ; Return with verified data in A
```

### Step-by-Step Explanation

#### Step 1: Initialize Port A as Input, Store Byte
```asm
ldx     #$00            ; DDRA = $00: input
stx     $7FE3           ; Set Port A to input
sta     $7FE1           ; Write byte to Port A
```

Interesting: We write the byte even though Port A is set to input. This works because the **port latch** holds the value even in input mode.

#### Step 2: Wait for Buffer Ready (TXE# Low)
```asm
lda     #$01            ; Bit 0 mask (TXE#)
L84FA:  bit     $7FE0           ; Test bit 0
        bne     L84FA           ; Loop if TXE# still high
```

Same pattern as USB_RECEIVE_BYTE: Wait for TXE# (transmit buffer empty) to go LOW, indicating space is available.

#### Step 3: Setup Write Strobe (HIGH then LOW)
```asm
lda     $7FE0           ; Read Port B
and     #$FB            ; Clear bit 2 (WR to LOW)
tax                     ; Save LOW state in X
ora     #$04            ; Set bit 2 (WR to HIGH)
sta     $7FE0           ; Write back - WR is now HIGH
```

Like the read strobe, we start with WR HIGH (inactive), then will pulse to LOW.

#### Step 4: Set Port A to OUTPUT
```asm
lda     #$FF            ; DDRA = $FF: All bits output
sta     $7FE3           ; Set Port A to output
```

Now we switch Port A to output mode, driving the data bus with our byte.

#### Step 5: Wait and Strobe
```asm
nop                     ; Wait for setup time (2µs)
nop
stx     $7FE0           ; WR low (write strobe) - tells FT245 to accept data
```

After the delay, we pulse WR LOW to tell the FT245RL to latch the data.

#### Step 6: Verify and Return
```asm
lda     $7FE1           ; Read Port A (verify)
ldx     #$00            ; DDRA = $00: return to input
stx     $7FE3           ; Write to Port A DDR
rts                     ; Return with verified byte in A
```

Finally, we read back the value (verification), reset Port A to input mode, and return.

---

## Part 4: Timing (DELAY_SPIN)

### Purpose

The FT245RL needs nanosecond-precision delays. We need a `DELAY_SPIN` routine that can delay for specific amounts of time.

### The Code

```asm
;===============================================================================
; DELAY_SPIN - Timing Loop (used for initialization delays)
;===============================================================================
; Location: $851E
;
; Inputs: X = outer loop counter
; Modifies: X, Flags (A preserved)
;===============================================================================
L851E:  phx                     ; Save X to stack (3 cycles)
        ldx     #$00            ; Inner counter = 0 (2 cycles)
L8521:  dex                     ; Decrement (2 cycles)
        bne     L8521           ; Loop if not zero (3 cycles)
                                ; Inner loop: 256 iterations × 5 = 1280 cycles
        plx                     ; Restore X (4 cycles)
        dex                     ; Decrement outer counter (2 cycles)
        bne     L851E           ; Loop if outer not zero (3 cycles)
        rts                     ; Return (6 cycles)
```

### Cycle Count Analysis

**Inner loop:** 256 iterations × 5 cycles = 1280 cycles

**Per outer iteration:**
- phx: 3
- ldx: 2
- [inner loop: 1280]
- plx: 4
- dex: 2
- bne: 3 (or 2 if branch not taken)
- Total: ~1296 cycles

**Example: X = $5D (93 decimal)**
- 93 × 1296 cycles ÷ 4,000,000 Hz = ~30ms delay

This is used in `HW_INIT_IO` to wait for the FT245RL to initialize.

---

## Complete USB Transaction Example

Here's how a complete receive operation works:

### Scenario: Monitor wants to read a command byte

```
Host (PC)                       SXB (W65C02)
════════════════════════════════════════════════════════

[has data to send]
                                MONITOR_LOOP is waiting
                                JSR USB_RECEIVE_BYTE
                                └─► Wait for RXF# LOW
                                
Sends byte ($43 = 'C')
[FT245RL buffers it]
RXF# goes LOW
(data ready)                    
                                RXF# LOW detected!
                                Assert RD#
                                Read Port A → A = $43
                                Release RD#
                                RTSReturn to monitor

                                Process command 0x43
                                JSR USB_SEND_BYTE
                                └─► Wait for TXE# LOW
                                └─► Pulse WR
                                └─► Return
                                Back to MONITOR_LOOP
```

---

## Common Patterns

### Pattern 1: Read Until Ready
```asm
lda     #mask           ; Load bit mask
loop:   bit     $7FE0           ; Test bit
        bne     loop            ; Branch if still set (not ready)
```

### Pattern 2: Pulse Strobe
```asm
lda     $7FE0           ; Read current value
ora     #bits           ; Set bits (HIGH/inactive)
tax                     ; Save
and     #~bits          ; Clear bits (LOW/active)
sta     $7FE0           ; Pulse active
nop                     ; Wait
stx     $7FE0           ; Release (set back to HIGH)
```

### Pattern 3: Change Port Direction
```asm
lda     #$00            ; Input
sta     $7FE3           ; Port A DDR
```

---

## Troubleshooting

### "USB not responding"
- Check: Is `HW_INIT_IO` being called? (should happen in RESET_HANDLER)
- Check: Does DELAY_SPIN complete? (check for stuck loops)

### "Corrupted data"
- Check: Are timing NOPs in place?
- Check: Is RD#/WR strobe timing correct?
- Check: Is Port A direction being changed at right time?

### "Can't send data"
- Check: Is TXE# being polled? (bit 0 of Port B)
- Check: Is WR strobe being pulsed?

---

## Further Learning

- **Want the hardware details?** See [USB FIFO Hardware](../hardware/usb-fifo.md)
- **Want full walkthroughs?** See [USB Communication Walkthrough](../walkthroughs/usb-communication.md)
- **Want to see it in use?** See how `monitor.s` calls these routines
- **Want to study FT245RL?** See `datasheets/FT245RL.pdf`
