# W65C02SXB Web IDE

Browser-based development environment for the W65C02SXB development board.

## Features

- 🖥️ **Web-based Editor** - Write 65C02 assembly code in your browser
- ⚡ **Client-side Assembler** - Complete 65C02 assembler (no server needed)
- � **Include File Support** - Use standard hardware definitions with `.include` directive
- 🔌 **USB Communication** - Direct USB connection via Web Serial API
- 📤 **Upload & Execute** - Assemble, upload, and run code on hardware
- 🐛 **Debugging** - Read registers, memory, and CPU state
- 📖 **Include File Viewer** - View and copy W65C02SXB hardware definitions

## Quick Start

1. **Open the IDE**: Open `index.html` in a modern browser (Chrome/Edge recommended)
2. **Connect**: Click "Connect" and select your W65C02SXB board
3. **Write Code**: Enter your 65C02 assembly code in the editor
4. **Assemble**: Click "Assemble" to compile your code
5. **Upload**: Click "Upload" to transfer the code to the board
6. **Run**: Click "Execute" to run your program

## Files

| File | Description |
|------|-------------|
| `index.html` | Main application interface |
| `style.css` | Application styling |
| `serial.js` | USB/Serial communication layer |
| `assembler.js` | 65C02 assembler implementation |
| `editor.js` | Editor integration and UI |
| `utils.js` | Utility functions |
| `sxb-include.s` | **W65C02SXB standard include file** |
| `example.txt` | Example assembly code |
| `sxb.py` | Python reference implementation |
| `test_sxb.py` | **Comprehensive testing suite** |
| `SINGLE_STEP_DIAGNOSIS.md` | **Single-step debugging issue analysis** |
| `TESTING.md` | Testing guide |

## Development

### Testing Protocol Changes

**⚠️ Always test new protocol features with Python first!**

```bash
# Install requirements
pip3 install pyserial

# Run all tests (auto-detect port)
python3 test_sxb.py

# Run specific test
python3 test_sxb.py --test handshake
python3 test_sxb.py --test rom
python3 test_sxb.py --test ram
python3 test_sxb.py --test execute
python3 test_sxb.py --test stub        # Single-step (basic)
python3 test_sxb.py --test simple      # Single-step diagnostic
python3 test_sxb.py --test program     # Single-step with IDE example

# Specify port manually
python3 test_sxb.py --port /dev/cu.usbserial-XXXXXX

# View help
python3 test_sxb.py --help
```

See [TESTING.md](TESTING.md) for complete testing guide.

### Protocol Commands

| Code | Command | Description |
|------|---------|-------------|
| 0x02 | WRITE_MEM | Write bytes to memory (24-bit address) |
| 0x03 | READ_MEM | Read bytes from memory (24-bit address) |
| 0x05 | EXECUTE | Execute code from CPU state PC |

### Memory Map

```
$0000-$7FFF : RAM (32KB)
$7E00-$7E0F : CPU State (for debugging)
$7F80-$7FEF : I/O chips (VIA, PIA, ACIA)
$8000-$FFFF : ROM (firmware)
```

## Using Include Files

The IDE supports `.include` directives for reusable hardware definitions:

```asm
; Include W65C02SXB hardware definitions
.include "w65c02sxb.inc"

; Now you can use constants like:
LDA #P_CARRY        ; Carry flag ($01)
STA VIA2            ; VIA2 base address ($7FE0)
LDA #USB_TXE        ; USB TXE bit ($01)
```

**Available Constants in sxb-include.s:**
- Memory map: `RAM_START`, `RAM_END`, `ROM_START`, `ROM_END`
- Peripherals: `ACIA1`, `PIA1`, `VIA1`, `VIA2`
- Register offsets for ACIA, PIA, VIA
- USB signals: `USB_TXE`, `USB_RXF`, `USB_WR`, `USB_RD`
- Processor flags: `P_CARRY`, `P_ZERO`, `P_NEGATIVE`, etc.
- ASCII constants: `ASCII_CR`, `ASCII_LF`, etc.

Click **"View Include"** button in the IDE to see all available constants.

## Browser Compatibility

- ✅ **Chrome** (recommended) - Full Web Serial API support
- ✅ **Edge** - Full Web Serial API support
- ❌ **Firefox** - No Web Serial API support yet
- ❌ **Safari** - No Web Serial API support yet

## Hardware Requirements

- W65C02SXB Development Board
- USB cable (board to computer)
- No additional drivers needed (uses FT245RL USB chip)

## Documentation

- [TESTING.md](TESTING.md) - Testing guide for protocol development
- [webdev.prompt.md](../.github/prompts/webdev.prompt.md) - Development guide
- [HARDWARE.md](../HARDWARE.md) - Hardware documentation

## License

Educational/Learning Project
