# W65C02SXB Quick Reference

**Quick lookup for I/O addresses, registers, and hardware specifications.**  
For detailed explanations, see [docs/](docs/).

## Memory Map

```text
$0000-$7EFF : RAM (32KB SRAM - 31.75KB usable)
$7F00-$7F7F : RAM (firmware workspace, 128 bytes)
$7F80-$7FFF : I/O Expansion Area (128 bytes decoded for peripherals)
  $7F80-$7F8F : ACIA1 (W65C51N) - Serial
  $7FA0-$7FAF : PIA1 (W65C21) - Parallel I/O
  $7FC0-$7FCF : VIA1 (W65C22) - General I/O
  $7FE0-$7FEF : VIA2 (W65C22) - USB + ROM banking
$8000-$FFFF : ROM (32KB window into 128KB Flash)
```

**Note:** The chip select decoding reserves $7F00-$7FFF (256 bytes) at the top of RAM for I/O expansion. Only $7F80-$7FEF are actively used by peripherals; $7F00-$7F7F is available as RAM but used by the firmware.

See [docs/architecture/memory-map.md](docs/architecture/memory-map.md) for details.

## I/O Chip Addresses

| Chip  | Base  | Range        | Function                      |
| ----- | ----- | ------------ | ----------------------------- |
| ACIA1 | $7F80 | $7F80-$7F8F  | Serial UART (optional)        |
| PIA1  | $7FA0 | $7FA0-$7FAF  | Parallel I/O                  |
| VIA1  | $7FC0 | $7FC0-$7FCF  | General purpose I/O           |
| VIA2  | $7FE0 | $7FE0-$7FEF  | USB interface + ROM banking   |

## VIA2 Registers ($7FE0) - USB Interface

| Offset | Address | Register | Function |
| ------ | ------- | -------- | -------- |
| +$00 | $7FE0 | ORB/IRB | Port B (control signals) |
| +$01 | $7FE1 | ORA/IRA | Port A (USB data bus) |
| +$02 | $7FE2 | DDRB | Port B direction |
| +$03 | $7FE3 | DDRA | Port A direction |
| +$0C | $7FEC | PCR | Peripheral control (ROM banking) |
| +$0D | $7FED | IFR | Interrupt flags |
| +$0E | $7FEE | IER | Interrupt enable |

See [docs/hardware/via-overview.md](docs/hardware/via-overview.md) for complete register set.

### VIA2 Port B ($7FE0) - FT245RL Control

| Bit | Signal | Dir | Function                      |
| --- | ------ | --- | ----------------------------- |
| 0   | TXE#   | In  | Low = can send to USB         |
| 1   | RXF#   | In  | Low = data available from USB |
| 2   | WR     | Out | Write strobe (pulse high)     |
| 3   | RD#    | Out | Read strobe (pulse low)       |

See [docs/hardware/usb-fifo.md](docs/hardware/usb-fifo.md) for protocol details.

## ROM Banking (VIA2 PCR)

4 banks × 32KB = 128KB total Flash ROM:

| Bank | Flash Address | CPU View    | CA1 | CB1         |
| ---- | ------------- | ----------- | --- | ----------- |
| 0    | $00000-$07FFF | $8000-$FFFF | 0   | 0           |
| 1    | $08000-$0FFFF | $8000-$FFFF | 0   | 1           |
| 2    | $10000-$17FFF | $8000-$FFFF | 1   | 0           |
| 3    | $18000-$1FFFF | $8000-$FFFF | 1   | 1 (default) |

> **Note:** Bank 3 contains WDC firmware (DO NOT ERASE)

See [docs/hardware/rom-banking.md](docs/hardware/rom-banking.md) for implementation.

## Interrupt Vectors

| Vector | Address | ROM Handler | Indirect Vector |
| -------- | ------- | ----------- | --------------- |
| NMI | $FFFA-$FFFB | $8104 | JMP ($7E72) |
| RESET | $FFFC-$FFFD | $8115 | Direct |
| IRQ/BRK | $FFFE-$FFFF | $8100 | JMP ($7E70) |

See [docs/architecture/interrupt-flow.md](docs/architecture/interrupt-flow.md).

## Firmware RAM Usage ($7E00-$7EFF)

| Address     | Size | Usage                                    |
| ----------- | ---- | ---------------------------------------- |
| $7E00-$7E0F | 16   | CPU state save area (A, X, Y, P, SP, PC) |
| $7E10       | 1    | CPU type (0=NMOS, 1=65C02)               |
| $7E11       | 1    | Interrupt flag                           |
| $7E1C       | 1    | Saved PCR (bank restore)                 |
| $7E70-$7E71 | 2    | IRQ vector (default: $8404)              |
| $7E72-$7E73 | 2    | NMI vector (default: $841E)              |

## USB Monitor Protocol

1. Host → $55 (sync byte 1)
2. Host → $AA (sync byte 2)
3. Device → $CC (acknowledge)
4. Host → $00-$09 (command number)
5. Execute command, goto step 1

See [docs/architecture/monitor-commands.md](docs/architecture/monitor-commands.md).

## Component Datasheets

All datasheets in [datasheets/](datasheets/):

- **W65C02S** - CPU ([w65c02s.pdf](datasheets/w65c02s.pdf))
- **W65C22** - VIA ([w65c22.pdf](datasheets/w65c22.pdf))
- **W65C21** - PIA ([w65c21.pdf](datasheets/w65c21.pdf))
- **W65C51N** - ACIA ([w65c51n.pdf](datasheets/w65c51n.pdf))
- **FT245RL** - USB FIFO ([FT245RL.pdf](datasheets/FT245RL.pdf))
- **SST39SF040** - Flash ROM ([SST39SFXXXA.pdf](datasheets/SST39SFXXXA.pdf))
- **Board** - Schematic ([W65C02SXB-schematic.pdf](datasheets/W65C02SXB-schematic.pdf)) **CRITICAL**

## Detailed Documentation

📚 **[docs/README.md](docs/README.md)** - Documentation index

### Learning Path

New to 6502 assembly? Start here:

1. [docs/LEARNING_GUIDE.md](docs/LEARNING_GUIDE.md) - Beginner's learning path
2. [docs/concepts/](docs/concepts/) - 6502 fundamentals
3. [docs/walkthroughs/](docs/walkthroughs/) - Step-by-step code analysis
4. [docs/architecture/](docs/architecture/) - System architecture
5. [docs/hardware/](docs/hardware/) - Hardware details
