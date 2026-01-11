# Memory Map

## Introduction

Understanding the memory map is **essential** for 6502 programming. The CPU uses addresses to access everything - RAM, ROM, and even hardware devices. It's like a city map where every building has a street address.

The W65C02SXB has a carefully organized 64KB address space:

```text
64KB Total Address Space
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  $8000-$FFFF   ROM (32KB)      ████████████████████████████ │
│                                                             │
│  $7F80-$7FEF   I/O (112 bytes) ██                           │
│                                                             │
│  $0000-$7F7F   RAM (~32KB)     ████████████████████████████ │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

In this document, we'll explore every region of memory and understand why each part is placed where it is.

## Prerequisites

This is a good starting point! No prior knowledge required, though these may help:

- Basic understanding of hexadecimal numbers
- [Registers](../concepts/registers.md) - CPU register basics

---

## The Complete Memory Map

Here's the full picture:

```text
$FFFF ┌─────────────────────────────────────────────────────────┐
      │                 Interrupt Vectors                       │
      │  $FFFA: NMI    $FFFC: RESET    $FFFE: IRQ              │
$FFFA ├─────────────────────────────────────────────────────────┤
      │                                                         │
      │                                                         │
      │                     ROM / Flash                         │
      │                                                         │
      │              32KB visible window                        │
      │           (into 128KB Flash memory)                     │
      │                                                         │
      │              Bank 0, 1, 2, or 3                         │
      │                                                         │
      │                                                         │
$8000 ├─────────────────────────────────────────────────────────┤
      │    VIA2 - USB Interface + ROM Banking    │ $7FE0-$7FEF │
      ├──────────────────────────────────────────┤             │
      │    VIA1 - General Purpose I/O            │ $7FC0-$7FCF │
      ├──────────────────────────────────────────┤     I/O     │
      │    PIA1 - Parallel I/O                   │ $7FA0-$7FAF │ Region
      ├──────────────────────────────────────────┤             │
      │    ACIA1 - Serial (Optional)             │ $7F80-$7F8F │
$7F80 ├─────────────────────────────────────────────────────────┤
      │                                                         │
      │          Firmware Variables ($7E00-$7F7F)               │
      │                                                         │
$7E00 ├─────────────────────────────────────────────────────────┤
      │                                                         │
      │                                                         │
      │                  General Purpose RAM                    │
      │                                                         │
      │                   ~31KB available                       │
      │                                                         │
      │                                                         │
$0200 ├─────────────────────────────────────────────────────────┤
      │                     Stack                               │
      │                  256 bytes                              │
$0100 ├─────────────────────────────────────────────────────────┤
      │                   Zero Page                             │
      │                  256 bytes                              │
$0000 └─────────────────────────────────────────────────────────┘
```

---

## RAM Region ($0000-$7EFF)

### Overview

The W65C02SXB has a **32KB SRAM chip**, but the top 256 bytes ($7F00-$7FFF) are decoded for I/O expansion by the board's chip select logic. This means **31.75KB is truly RAM**, while the top 256 bytes can map to peripheral devices.

| Region | Address Range | Size | Purpose |
| ------ | ------------- | ---- | ------- |
| Zero Page | $0000-$00FF | 256 bytes | Fast access variables |
| Stack | $0100-$01FF | 256 bytes | CPU stack |
| General RAM | $0200-$7DFF | ~31KB | Free for programs |
| Firmware RAM | $7E00-$7EFF | 256 bytes | Reserved for monitor |
| **I/O Expansion** | **$7F00-$7FFF** | **256 bytes** | **Decoded for peripherals** |

**Important:** While the SRAM chip itself is 32KB ($0000-$7FFF), the board's address decoding "carves out" the region $7F00-$7FFF for I/O devices. The firmware uses $7F00-$7F7F as regular RAM since no I/O is mapped there, but $7F80-$7FEF is where the actual peripheral chips live.

---

## I/O Expansion Area ($7F00-$7FFF)

### What is the I/O Expansion Area?

The top 256 bytes of the 64KB address space are reserved for **memory-mapped I/O**. This is where hardware devices (chips) appear as if they were memory locations.

**How it works:**

When the CPU accesses addresses in the range $7F00-$7FFF, the board's **chip select** logic activates peripheral chips instead of (or alongside) RAM. This is how the CPU communicates with hardware - by reading and writing to these special addresses.

### The I/O Map

```text
$7FFF ┌─────────────────────────────────────┐
      │     VIA2 ($7FE0-$7FEF)              │  USB + ROM banking
$7FE0 ├─────────────────────────────────────┤
      │     (Unused $7FD0-$7FDF)            │
$7FD0 ├─────────────────────────────────────┤
      │     VIA1 ($7FC0-$7FCF)              │  General purpose I/O
$7FC0 ├─────────────────────────────────────┤
      │     (Unused $7FB0-$7FBF)            │
$7FB0 ├─────────────────────────────────────┤
      │     PIA1 ($7FA0-$7FAF)              │  Parallel I/O
$7FA0 ├─────────────────────────────────────┤
      │     (Unused $7F90-$7F9F)            │
$7F90 ├─────────────────────────────────────┤
      │     ACIA1 ($7F80-$7F8F)             │  Serial (optional)
$7F80 ├─────────────────────────────────────┤
      │     Firmware RAM ($7F00-$7F7F)      │  Can be used as RAM
$7F00 └─────────────────────────────────────┘
```

**Why gaps?** Each peripheral has a 16-byte ($10) "slot", but only uses a few registers. The gaps are reserved for potential expansion or additional peripherals.

### Example: Writing to Hardware

When you write to $7FE0, you're not writing to RAM - you're sending a value to **VIA2 Port B**:

```asm
lda     #%00000100              ; Bit 2 = WR signal
sta     $7FE0                   ; Write to VIA2 Port B
```

The VIA2 chip "sees" this write and changes its physical output pins. This is how software controls hardware!

### Firmware RAM ($7F00-$7F7F)

Notice that $7F00-$7F7F has no I/O chips mapped. The firmware uses this as regular RAM for its variables, since the SRAM chip still responds here. It's like a "bonus" 128 bytes between general RAM and the I/O region.

---

### Zero Page ($0000-$00FF)

Zero Page is the most **special** part of RAM. Why?

1. **Faster access** - Instructions using Zero Page are 1 byte shorter
2. **Special addressing modes** - Only Zero Page supports indirect addressing
3. **Less code size** - `LDA $50` is 2 bytes, `LDA $0050` is 3 bytes

```text
Zero Page Usage:

$0000 ┌───────────────────────────────────────┐
      │ System variables (firmware uses some) │
$0010 ├───────────────────────────────────────┤
      │                                       │
      │     Available for user programs       │
      │                                       │
$00F0 ├───────────────────────────────────────┤
      │    Often used for pointers            │
$00FF └───────────────────────────────────────┘
```

#### Zero Page vs Absolute Addressing

```asm
; Zero Page addressing - 2 bytes, 3 cycles
        lda     $50             ; Load from Zero Page $50

; Absolute addressing - 3 bytes, 4 cycles  
        lda     $0050           ; Same location, but slower!

; Zero Page indirect - ONLY works with Zero Page
        lda     ($50)           ; Load from address stored at $50-$51
```

### The Stack ($0100-$01FF)

The **Stack** is a 256-byte region used automatically by the CPU for:

- Saving return addresses during `JSR`
- Pushing/pulling registers with `PHA`, `PLA`, `PHP`, `PLP`
- Saving state during interrupts

```text
Stack Operation (grows downward):

Initial:        After PUSH:     After PUSH:     After POP:
SP = $FF        SP = $FE        SP = $FD        SP = $FE
                                
$01FF [empty]   $01FF [data1]   $01FF [data1]   $01FF [data1]
$01FE [empty]   $01FE [empty]   $01FE [data2]   $01FE [gone]
$01FD [empty]   $01FD [empty]   $01FD [empty]   $01FD [empty]
   ▲               ▲               ▲               ▲
   SP              SP              SP              SP
```

**Code Example:**

```asm
; JSR uses the stack automatically
        jsr     SUBROUTINE      ; Pushes return address ($01FE, $01FD)
        ; ... code continues here after RTS

SUBROUTINE:
        pha                     ; Push A to stack ($01FC)
        ; ... do something
        pla                     ; Pull A from stack
        rts                     ; Pull return address, jump back
```

### General Purpose RAM ($0200-$7DFF)

This is **your playground** - about 31KB of free RAM for:

- Program variables
- Buffers for data processing
- Copy of routines that need to run from RAM (like Flash programming)

```text
Common Usage Pattern:

$0200 ┌───────────────────────────────────────┐
      │  Small buffers, temporary storage     │
$0300 ├───────────────────────────────────────┤
      │                                       │
      │     Main program data area            │
      │                                       │
$7000 ├───────────────────────────────────────┤
      │  Large buffers (if needed)            │
$7DFF └───────────────────────────────────────┘
```

### Firmware RAM ($7E00-$7F7F)

The WDC firmware reserves this area for its own use:

| Address | Size | Purpose |
| ------- | ---- | ------- |
| $7E00-$7E0F | 16 | CPU state save area (A, X, Y, SP, P, PC) |
| $7E10 | 1 | CPU type flag (0=NMOS, 1=CMOS) |
| $7E11 | 1 | Interrupt source flag |
| $7E12-$7E13 | 2 | Counter/reserved |
| $7E14-$7E18 | 5 | Saved Zero Page values |
| $7E19-$7E1F | 7 | Various firmware flags |
| $7E70-$7E71 | 2 | IRQ vector (indirect jump target) |
| $7E72-$7E73 | 2 | NMI vector (indirect jump target) |

**Important:** Don't overwrite $7E00-$7E7F if you want the monitor to work correctly!

---

## I/O Region ($7F80-$7FEF)

### What is Memory-Mapped I/O?

The 65C02 doesn't have special I/O instructions. Instead, hardware devices appear as **memory addresses**. Reading or writing these addresses communicates with the hardware!

```text
Reading a hardware register:
┌─────────┐         ┌─────────┐
│   CPU   │  LDA    │   VIA   │
│         │ $7FE1   │  Chip   │
│    A ◄──┼─────────┤  Port A │
│         │         │         │
└─────────┘         └─────────┘
    The VIA puts its Port A data on the data bus,
    and the CPU reads it into the Accumulator.
```

### I/O Chip Summary

| Chip  | Address     | Purpose             | Registers    |
| ----- | ----------- | ------------------- | ------------ |
| ACIA1 | $7F80-$7F8F | Serial UART         | 4 registers  |
| PIA1  | $7FA0-$7FAF | Parallel I/O        | 4 registers  |
| VIA1  | $7FC0-$7FCF | General I/O, timers | 16 registers |
| VIA2  | $7FE0-$7FEF | USB + ROM banking   | 16 registers |

### ACIA1 - Serial Interface ($7F80-$7F8F)

The W65C51N provides optional serial communication (RS-232 style):

| Address | Register | Purpose |
| ------- | -------- | ------- |
| $7F80 | DATA | Transmit/Receive data byte |
| $7F81 | SR | Status register |
| $7F82 | CMD | Command register |
| $7F83 | CR | Control register (baud rate, etc.) |

**Note:** The SXB primarily uses USB (via VIA2), not serial. ACIA1 is available but not used by the default firmware.

### PIA1 - Parallel Interface ($7FA0-$7FAF)

The W65C21 PIA provides additional parallel I/O:

| Address | Register | Purpose |
| ------- | -------- | ------- |
| $7FA0 | ORA/DDRA | Port A data or direction |
| $7FA1 | CRA | Control register A |
| $7FA2 | ORB/DDRB | Port B data or direction |
| $7FA3 | CRB | Control register B |

The PIA is simpler than the VIA - just two 8-bit ports with basic handshaking.

### VIA1 - General Purpose I/O ($7FC0-$7FCF)

VIA1 is available for your projects:

| Address | Register | Purpose |
| ------- | -------- | ------- |
| $7FC0 | ORB/IRB | Port B data |
| $7FC1 | ORA/IRA | Port A data |
| $7FC2 | DDRB | Port B direction |
| $7FC3 | DDRA | Port A direction |
| $7FC4-$7FC5 | T1C | Timer 1 counter |
| $7FC6-$7FC7 | T1L | Timer 1 latch |
| $7FC8-$7FC9 | T2C | Timer 2 counter |
| $7FCA | SR | Shift register |
| $7FCB | ACR | Auxiliary control |
| $7FCC | PCR | Peripheral control |
| $7FCD | IFR | Interrupt flags |
| $7FCE | IER | Interrupt enable |
| $7FCF | ORA (NH) | Port A (no handshake) |

### VIA2 - USB and ROM Banking ($7FE0-$7FEF)

VIA2 is **critical** - it handles USB communication and ROM bank selection:

| Address | Register | Special Purpose on SXB |
| ------- | -------- | ---------------------- |
| $7FE0 | ORB/IRB | USB control signals (TXE#, RXF#, WR, RD#) |
| $7FE1 | ORA/IRA | USB data bus (8-bit bidirectional) |
| $7FE2 | DDRB | USB control direction |
| $7FE3 | DDRA | USB data direction |
| $7FEC | PCR | **ROM bank selection** (CA1, CB1 bits) |

**USB Signals on Port B:**

| Bit | Signal | Direction | Meaning |
| --- | ------ | --------- | ------- |
| 0 | TXE# | Input | 0 = Can send data |
| 1 | RXF# | Input | 0 = Data available |
| 2 | WR | Output | Pulse high to send |
| 3 | RD# | Output | Hold low to read |

---

## ROM Region ($8000-$FFFF)

### The 32KB Window

The CPU can only see addresses $8000-$FFFF for ROM - that's 32KB. But the SXB has **128KB of Flash ROM**! How does this work?

**ROM Banking:** The 128KB Flash is divided into four 32KB banks. Only one bank is visible at a time in the $8000-$FFFF "window."

```text
128KB Flash ROM                    CPU View ($8000-$FFFF)
┌─────────────────┐               ┌─────────────────┐
│                 │               │                 │
│  Bank 3 (WDC)   │──── Select ──►│                 │
│  $18000-$1FFFF  │       ▲       │  Only ONE bank  │
├─────────────────┤       │       │  visible here   │
│  Bank 2 (User)  │───────┤       │  at a time!     │
│  $10000-$17FFF  │       │       │                 │
├─────────────────┤       │       │                 │
│  Bank 1 (User)  │───────┤       │                 │
│  $08000-$0FFFF  │       │       │                 │
├─────────────────┤       │       │                 │
│  Bank 0 (User)  │───────┘       │                 │
│  $00000-$07FFF  │               │                 │
└─────────────────┘               └─────────────────┘
```

### Bank Selection

Banks are selected by writing to VIA2's PCR register ($7FEC):

| PCR Bit 4 (CB1) | PCR Bit 0 (CA1) | Bank | Content          |
| --------------- | --------------- | ---- | ---------------- |
| 0               | 0               | 0    | User program     |
| 0               | 1               | 1    | User program     |
| 1               | 0               | 2    | User program     |
| 1               | 1               | 3    | **WDC Firmware** |

**Default:** Bank 3 is selected at reset (pull-up resistors on CA1/CB1).

### Interrupt Vectors ($FFFA-$FFFF)

The top 6 bytes of ROM are **critical** - they contain the interrupt vectors:

| Address     | Vector | Points To | Purpose                    |
| ----------- | ------ | --------- | -------------------------- |
| $FFFA-$FFFB | NMI    | $8104     | Non-Maskable Interrupt     |
| $FFFC-$FFFD | RESET  | $8115     | Power-on/Reset             |
| $FFFE-$FFFF | IRQ    | $8100     | IRQ/BRK                    |

```text
Vector Layout:

$FFFA: $04  ─┐
$FFFB: $81  ─┴── NMI vector = $8104

$FFFC: $15  ─┐
$FFFD: $81  ─┴── RESET vector = $8115

$FFFE: $00  ─┐
$FFFF: $81  ─┴── IRQ vector = $8100
```

**Why are these at fixed addresses?**

The 65C02 CPU is **hardwired** to look at these specific addresses when interrupts occur or on reset. You cannot change these addresses - they're built into the silicon!

---

## Address Decoding

### How Does the Hardware Know?

When the CPU puts an address on the bus, how does the right chip respond?

```text
Address Bus Analysis:

Address: $7FE1 = %0111 1111 1110 0001
                  │││         │││
                  │││         ││└── A0 = 1  ─┐
                  │││         │└─── A1 = 0   │ Selects which
                  │││         └──── A2 = 0   │ VIA register
                  │││               A3 = 0  ─┘
                  ││└────────────── VIA2 selected (not VIA1)
                  │└─────────────── I/O region ($7Fxx)
                  └──────────────── RAM/I/O (not ROM)
```

The hardware uses **chip select** logic to enable only the correct device.

### Chip Select Map

| Address Pattern | Active Device       |
| --------------- | ------------------- |
| $0000-$7EFF     | RAM                 |
| $7F80-$7F8F     | ACIA1               |
| $7FA0-$7FAF     | PIA1                |
| $7FC0-$7FCF     | VIA1                |
| $7FE0-$7FEF     | VIA2                |
| $8000-$FFFF     | ROM (current bank)  |

---

## Practical Examples

### Example 1: Reading from Different Regions

```asm
; Read from Zero Page (fast!)
        lda     $50             ; 2 bytes, 3 cycles

; Read from general RAM
        lda     $2000           ; 3 bytes, 4 cycles

; Read from I/O (VIA2 Port A - USB data)
        lda     $7FE1           ; 3 bytes, 4 cycles + hardware timing

; Read from ROM
        lda     $8500           ; 3 bytes, 4 cycles
```

### Example 2: Checking Available RAM

```asm
;===============================================================================
; Find top of usable RAM (simple method)
;===============================================================================
FIND_RAM_TOP:
        lda     #$00
        ldx     #$7D            ; Start at $7D00
        
@test:  stx     @addr+2         ; Self-modify high byte
@addr:  sta     $FF00           ; Write to test address
        cmp     $FF00           ; Read back
        bne     @found          ; If different, not RAM
        dex
        bne     @test
        
@found: inx                     ; X = highest RAM page + 1
        rts
```

### Example 3: I/O Access Pattern

```asm
;===============================================================================
; Typical hardware access pattern
;===============================================================================
CHECK_USB_STATUS:
        lda     VIA2_ORB        ; Read Port B ($7FE0)
        and     #$02            ; Mask RXF# bit
        bne     @no_data        ; High = no data
        
        ; Data available!
        lda     #$00
        sta     VIA2_DDRA       ; Port A = input
        lda     VIA2_ORB
        and     #$F7            ; Clear RD# (bit 3)
        sta     VIA2_ORB        ; Assert RD#
        nop                     ; Wait
        lda     VIA2_ORA        ; Read data byte
        ; ... process byte
        
@no_data:
        rts
```

---

## Common Pitfalls

### Pitfall 1: Using Reserved RAM

```asm
; WRONG - Overwrites firmware variables!
        lda     #$00
        sta     $7E00           ; This is the CPU state save area!

; CORRECT - Use free RAM
        lda     #$00
        sta     $0200           ; Safe area for user data
```

### Pitfall 2: Confusing ROM and RAM

```asm
; WRONG - Can't write to ROM!
        lda     #$55
        sta     $8500           ; This does nothing (ROM is read-only)

; CORRECT - Use RAM for variables
        lda     #$55
        sta     $0500           ; RAM is writable
```

### Pitfall 3: Wrong I/O Address

```asm
; WRONG - There's nothing at $7F90!
        lda     $7F90           ; Not a valid I/O address

; CORRECT - Use documented addresses
        lda     $7FE0           ; VIA2 Port B (USB status)
```

---

## Summary

| Region | Address | Size | Purpose |
| ------ | ------- | ---- | ------- |
| Zero Page | $0000-$00FF | 256 B | Fast variables, pointers |
| Stack | $0100-$01FF | 256 B | CPU stack (automatic) |
| Free RAM | $0200-$7DFF | ~31 KB | User programs and data |
| Firmware RAM | $7E00-$7F7F | 384 B | Monitor variables |
| ACIA1 | $7F80-$7F8F | 16 B | Serial (optional) |
| PIA1 | $7FA0-$7FAF | 16 B | Parallel I/O |
| VIA1 | $7FC0-$7FCF | 16 B | General I/O |
| VIA2 | $7FE0-$7FEF | 16 B | USB + ROM banking |
| ROM | $8000-$FFFF | 32 KB | Code (4 banks available) |
| Vectors | $FFFA-$FFFF | 6 B | NMI, RESET, IRQ |

---

## Hands-On Exercises

### Exercise 1: Address Classification

Classify each address as Zero Page, Stack, RAM, I/O, or ROM:

- $0050
- $01A0
- $7FC1
- $9000
- $FFFE

### Exercise 2: Calculate Usable RAM

How much RAM is available for user programs if the firmware uses $7E00-$7F7F?

### Exercise 3: I/O Identification

You read $0A from address $7FE0. What does this tell you about USB status?

---

**Answers:**

**Exercise 1:**

- $0050 → **Zero Page**
- $01A0 → **Stack**
- $7FC1 → **I/O** (VIA1 Port A)
- $9000 → **ROM**
- $FFFE → **ROM** (IRQ vector low byte)

**Exercise 2:**

```text
Total RAM: $0000-$7FFF = 32,768 bytes
Minus Zero Page reserved: ~16 bytes = $0000-$000F
Minus Stack: 256 bytes = $0100-$01FF
Minus Firmware: 384 bytes = $7E00-$7F7F

Available: 32,768 - 16 - 256 - 384 = 32,112 bytes (~31.4 KB)

But practically, $0200-$7DFF = 31,744 bytes is "user safe"
```

**Exercise 3:**

```text
$7FE0 = VIA2 Port B (USB control signals)
$0A = %00001010

Bit 0 (TXE#) = 0 → Can send data to PC
Bit 1 (RXF#) = 1 → No data waiting from PC
Bit 2 (WR)   = 0 → Not currently writing
Bit 3 (RD#)  = 1 → Not currently reading

Status: Ready to send, nothing to receive.
```

---

## Next Steps

- [Boot Sequence](boot-sequence.md) - What happens at power-on
- [ROM Banking](../hardware/rom-banking.md) - Using all 128KB of Flash
- [VIA Overview](../hardware/via-overview.md) - Deep dive into VIA registers

---

📚 **Related Documentation:**

- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [W65C02SXB Schematic](../../datasheets/W65C02SXB-schematic.pdf) - Address decoding details
