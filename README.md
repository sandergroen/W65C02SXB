# W65C02SXB Firmware Reverse Engineering

**Status:** ✅ **100% Complete** - Byte-perfect 128KB binary match  
**MD5:** `e94f1926e5e612d37144e2bf980a78b5`

## Quick Start

```bash
make        # Build sxb.bin (128KB, matches firmware-dump.bin)
make clean  # Clean build artifacts
```

## Project Structure

```text
firmware/
├── src/
│   ├── inc/                 # Hardware definitions
│   │   ├── w65c02sxb.inc    # Board memory map
│   │   ├── w65c21.inc       # PIA registers
│   │   ├── w65c22.inc       # VIA registers
│   │   └── w65c51.inc       # ACIA registers
│   ├── data.s               # HEADER + DATA_TABLE segments
│   ├── main.s               # Interrupt handlers + initialization
│   └── code_bytes.s         # Remaining firmware (32KB as .byte)
├── datasheets/              # Hardware documentation
├── build/                   # Build output (generated)
├── firmware-dump.bin        # Original 128KB firmware dump
├── sxb.bin                  # Our output (128KB, identical)
├── sxb.cfg                  # Linker configuration
├── build_full.py            # Combines banks into 128KB
├── Makefile                 # Build system
├── AGENTS.md                # AI agent instructions
└── HARDWARE.md              # Board hardware documentation
```

## Prerequisites

```bash
# macOS
brew install cc65

# Linux
sudo apt-get install cc65
```

## How It Works

The 128KB Flash ROM contains 4 banks of 32KB each:

| Bank | Content | Description |
|------|---------|-------------|
| 0-2  | Empty ($FF) | User banks (erased flash) |
| 3    | WDC firmware | Our reverse-engineered code |

The build process:

1. **ca65** assembles `data.s` + `main.s` → Bank 3 (32KB)
2. **build_full.py** prepends 3 empty banks → 128KB output

## Architecture

### Memory Map

```text
$0000-$7FFF : RAM (32KB)
$7F80-$7F8F : VIA1
$7F90-$7F9F : VIA2 (USB + ROM banking)
$7FA0-$7FAF : PIA1
$7FB0-$7FBF : ACIA1
$8000-$FFFF : ROM (32KB bank window)
```

### Interrupt System

The firmware uses indirect interrupt vectors through RAM:

```text
IRQ → $8100 → JMP ($7E70) → actual handler
NMI → $8104 → JMP ($7E72) → actual handler
```

This allows runtime modification of interrupt handlers (used by TIDE debugger).

### ROM Structure

```text
$8000-$807F : Header (WDC signature, version)
$8080-$80FF : Function pointer table
$8100-$81A8 : Interrupt handlers (documented in main.s)
$81A9-$FFF9 : Main code (in code_bytes.s)
$FFFA-$FFFF : Interrupt vectors
```

## Key Discoveries

1. **Indirect Interrupts** - RAM vectors at $7E70-$7E73 enable runtime handler changes
2. **USB FIFO** - Uses FT245RL parallel interface (not UART)
3. **CPU Detection** - WAI instruction test distinguishes NMOS/CMOS
4. **ROM Banking** - 4×32KB banks via VIA2 CA1/CB1 signals

## Documentation

- **HARDWARE.md** - Complete board hardware documentation
- **AGENTS.md** - Reverse engineering workflow for AI agents
- **datasheets/** - Component datasheets (CPU, VIA, ACIA, USB FIFO)

## License

Educational reverse engineering project. Original firmware © Western Design Center.
