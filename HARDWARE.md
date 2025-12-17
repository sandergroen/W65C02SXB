# W65C02SXB Hardware Documentation

## Overview

The W65C02SXB is a development board from Western Design Center featuring the W65C02S processor with 32KB RAM and 128KB Flash ROM.

## Memory Map

Based on firmware analysis and schematic verification:

```text
$0000-$7EFF : RAM (32KB SRAM, usable area)
$7F00-$7F7F : RAM (reserved for firmware variables)
$7F80-$7F8F : ACIA1 (W65C51N) - Serial interface
$7FA0-$7FAF : PIA1 (W65C21) - Parallel I/O
$7FC0-$7FCF : VIA1 (W65C22) - General purpose I/O
$7FE0-$7FEF : VIA2 (W65C22) - USB/FT245RL + ROM banking
$8000-$FFFF : ROM (32KB visible window into 128KB Flash)
```

**Note:** The I/O addresses above are verified from the actual firmware code.

## I/O Chip Addresses

| Chip | Base Address | Range | Function |
|------|--------------|-------|----------|
| ACIA1 | $7F80 | $7F80-$7F8F | Serial UART (optional) |
| PIA1 | $7FA0 | $7FA0-$7FAF | Parallel I/O |
| VIA1 | $7FC0 | $7FC0-$7FCF | General purpose I/O |
| VIA2 | $7FE0 | $7FE0-$7FEF | USB interface + ROM banking |

## Flash ROM Banking

The board contains a **128KB Flash ROM** divided into **four 32KB banks**:

| Bank | Flash Address | Usage |
|------|---------------|-------|
| 0 | $00000-$07FFF | User bank |
| 1 | $08000-$0FFFF | User bank |
| 2 | $10000-$17FFF | User bank |
| 3 | $18000-$1FFFF | WDC firmware (**DO NOT ERASE**) |

Each bank maps to CPU address $8000-$FFFF based on bank selection.

### Bank Selection (VIA2 PCR)

Bank selection is controlled via **VIA2 CA1 and CB1** pins:

| CA1 | CB1 | Bank | LEDs |
|-----|-----|------|------|
| 0 | 0 | 0 | Both ON |
| 0 | 1 | 1 | FAMS ON |
| 1 | 0 | 2 | FA15 ON |
| 1 | 1 | 3 | Both OFF (default) |

**Note:** Bank 3 (WDC firmware) is selected on reset via pull-up resistors.

## VIA2 - USB Interface ($7FE0)

VIA2 is connected to the **FT245RL USB FIFO** chip:

### Register Map

| Address | Register | Function |
|---------|----------|----------|
| $7FE0 | ORB/IRB | Port B data (control signals) |
| $7FE1 | ORA/IRA | Port A data (USB data bus) |
| $7FE2 | DDRB | Port B direction |
| $7FE3 | DDRA | Port A direction |
| $7FEC | PCR | Peripheral control (ROM banking) |

### Port B Control Signals ($7FE0)

| Bit | Signal | Direction | Function |
|-----|--------|-----------|----------|
| 0 | TXE# | Input | Low = FT245 can accept data |
| 1 | RXF# | Input | Low = FT245 has data available |
| 2 | WR | Output | Write strobe (active high) |
| 3 | RD# | Output | Read strobe (active low) |

### USB Communication Protocol

**Receive byte:**

1. Wait for RXF# (bit 1) = 0
2. Set RD# (bit 3) = 0
3. Read byte from Port A ($7FE1)
4. Set RD# = 1

**Send byte:**

1. Wait for TXE# (bit 0) = 0
2. Set DDRA = $FF (output)
3. Write byte to Port A
4. Pulse WR (bit 2) high then low
5. Set DDRA = $00 (input)

## VIA1 - General Purpose I/O ($7FC0)

VIA1 provides general purpose parallel I/O:

| Address | Register | Function |
|---------|----------|----------|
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
| $7FCF | ORA/IRA | Port A (no handshake) |

## ACIA1 - Serial Interface ($7F80)

The W65C51N provides optional serial communication:

| Address | Register | Function |
|---------|----------|----------|
| $7F80 | DATA | Transmit/Receive data |
| $7F81 | SR | Status register |
| $7F82 | CMD | Command register |
| $7F83 | CR | Control register |

**Note:** The board primarily uses USB (FT245RL), not serial UART.

## PIA1 - Parallel Interface ($7FA0)

The W65C21 provides additional parallel I/O:

| Address | Register | Function |
|---------|----------|----------|
| $7FA0 | ORA/DDRA | Port A data/direction |
| $7FA1 | CRA | Control register A |
| $7FA2 | ORB/DDRB | Port B data/direction |
| $7FA3 | CRB | Control register B |

## Interrupt Vectors

| Vector | Address | ROM Location | Handler |
|--------|---------|--------------|---------|
| NMI | $FFFA-$FFFB | $8104 | Indirect via $7E72 |
| RESET | $FFFC-$FFFD | $8115 | System initialization |
| IRQ/BRK | $FFFE-$FFFF | $8100 | Indirect via $7E70 |

The firmware uses **indirect interrupt vectors** in RAM, allowing runtime modification of handlers.

## Firmware RAM Usage ($7E00-$7EFF)

| Address | Size | Usage |
|---------|------|-------|
| $7E00-$7E0F | 16 | CPU state save area |
| $7E10 | 1 | CPU type flag (NMOS/CMOS) |
| $7E11 | 1 | Interrupt flag |
| $7E12-$7E13 | 2 | Reserved |
| $7E14-$7E18 | 5 | Saved zero page |
| $7E19-$7E1F | 7 | Various flags |
| $7E70-$7E71 | 2 | IRQ vector (indirect) |
| $7E72-$7E73 | 2 | NMI vector (indirect) |

## Component Datasheets

| Component | Datasheet | Description |
|-----------|-----------|-------------|
| W65C02S | w65c02s.pdf | CPU |
| W65C22 | w65c22.pdf | VIA |
| W65C21 | w65c21.pdf | PIA |
| W65C51N | w65c51n.pdf | ACIA |
| FT245RL | FT245RL.pdf | USB FIFO |
| SST39SF040 | SST39SFXXXA.pdf | Flash ROM |
| Board | W65C02SXB.pdf | Board documentation |
| Schematic | W65C02SXB-schematic.pdf | **Critical reference** |

## Common Pitfalls

1. **Wrong I/O addresses** - Use $7FE0 for VIA2, not $7F90
2. **Erasing Bank 3** - Requires external programmer to recover
3. **USB vs UART** - Board uses FT245 USB FIFO, not ACIA UART
4. **Bank verification** - Check LEDs before erasing
