# W65C02SXB Firmware Reverse Engineering

Complete reverse-engineered firmware for the W65C02SXB development board, fully documented and buildable with byte-perfect output.

**Status:** ✅ **100% Complete**  
**Binary:** Byte-perfect 128KB match (MD5: `e94f1926e5e612d37144e2bf980a78b5`)

## What Is This?

This project contains the **reverse-engineered source code** of the WDC factory firmware for the W65C02SXB board. It serves as:

- **Learning resource** for 6502/65C02 assembly programming
- **Reference implementation** of USB FIFO communication (FT245RL)
- **Documentation** of ROM banking and hardware interaction
- **Case study** in firmware reverse engineering

👉 **New to 6502?** Start with [docs/LEARNING_GUIDE.md](docs/LEARNING_GUIDE.md)

## Quick Start

```bash
# Install assembler (macOS)
brew install cc65

# Build firmware
make        # Creates sxb.bin (128KB, matches original)
make clean  # Clean build artifacts
```

**Linux:** `sudo apt-get install cc65`

## Project Structure

```text
firmware/
├── src/                     # Source code (fully documented)
│   ├── data.s               # Header, version, function pointers
│   ├── main.s               # Reset, CPU detection, vectors
│   ├── monitor.s            # Monitor sync loop, commands
│   ├── commands.s           # 10 command handlers
│   ├── interrupts.s         # IRQ/BRK handling
│   ├── usb.s                # USB FIFO communication
│   ├── banking.s            # ROM bank helpers
│   ├── via2.s               # Address alignment
│   └── inc/                 # Hardware register definitions
├── docs/                    # Educational documentation
│   ├── LEARNING_GUIDE.md    # Start here (beginners)
│   ├── concepts/            # 6502 fundamentals
│   ├── walkthroughs/        # Step-by-step analysis
│   ├── architecture/        # System design
│   └── hardware/            # Hardware details
├── datasheets/              # Component PDFs
├── webide/                  # Web-based tools
├── QUICKREF.md              # I/O address quick reference
├── AGENTS.md                # AI reverse engineering guide
├── Makefile                 # Build system
└── README.md                # This file
```

## What's Included

### Source Code ([src/](src/))

Fully documented 65C02 assembly source files:

- [data.s](src/data.s) - Header, version string, function pointers ($8000-$80FF)
- [main.s](src/main.s) - Reset handler, CPU detection, vectors ($8100-$81A8)
- [monitor.s](src/monitor.s) - Monitor sync loop, command dispatch ($81A9-$81F9)
- [commands.s](src/commands.s) - 10 command handlers ($81FA-$8403)
- [interrupts.s](src/interrupts.s) - IRQ/BRK handling, state save ($8404-$846D)
- [usb.s](src/usb.s) - USB FIFO + VIA2 init ($8476-$851E)
- [banking.s](src/banking.s) - ROM bank helpers ($8529-$8530)
- [via2.s](src/via2.s) - Address alignment placeholder ($8537)
- [inc/](src/inc/) - Hardware register definitions

All source files have comprehensive line-by-line comments.

### Documentation ([docs/](docs/))

Complete learning resources for beginners:

- **[LEARNING_GUIDE.md](docs/LEARNING_GUIDE.md)** - Start here if new to 6502
- **[concepts/](docs/concepts/)** - 6502 fundamentals (registers, stack, addressing)
- **[walkthroughs/](docs/walkthroughs/)** - Step-by-step code analysis
- **[architecture/](docs/architecture/)** - System design and flow
- **[hardware/](docs/hardware/)** - VIA, USB FIFO, ROM banking details

### Reference Files

- **[QUICKREF.md](QUICKREF.md)** - Quick I/O address lookup
- **[datasheets/](datasheets/)** - Component datasheets (CPU, VIA, USB, Flash)
- **[webide/](webide/)** - Web-based assembler/disassembler tool

## How It Works

The W65C02SXB has **128KB Flash ROM** (4 banks × 32KB):

- **Banks 0-2**: User programmable space
- **Bank 3**: WDC factory firmware (this project)

**Build process:**

1. **ca65** assembles source files → object files
2. **ld65** links objects → Bank 3 (32KB)
3. **build_full.py** prepends 3 empty banks → 128KB output

See [docs/architecture/boot-sequence.md](docs/architecture/boot-sequence.md) for firmware startup details.

## Key Features Documented

✅ **USB FIFO Communication** - FT245RL protocol with timing (not UART)  
✅ **ROM Banking** - 4-bank system via VIA2 PCR  
✅ **Indirect Interrupts** - Runtime-modifiable handlers  
✅ **CPU Detection** - WAI instruction test for NMOS/CMOS  
✅ **Monitor Protocol** - 10-command USB interface  
✅ **BRK Detection** - Software breakpoint support

## For AI Agents

- **[AGENTS.md](AGENTS.md)** - Reverse engineering methodology and workflow

## License & Acknowledgments

Educational reverse engineering project for learning purposes.  
Original firmware © Western Design Center, Inc.

**Thanks to:**

- **Western Design Center** - Original firmware authors
- **cc65 Project** - Excellent 6502/65C02 toolchain
- **FTDI** - FT245RL USB FIFO documentation
