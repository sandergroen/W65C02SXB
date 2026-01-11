# Agent Instructions for W65C02SXB Firmware Reverse Engineering

## Project Overview

This project is focused on **reverse engineering the firmware-dump.bin** (WDC factory firmware) for the W65C02SXB development board. The goal is to produce readable, well-documented 65C02 assembly source code that reproduces the original binary.

**Primary Objective:** Learn how the original WDC firmware works by analyzing and documenting the binary.

**Secondary Objective:** Create a reproducible ca65 assembly source that can be assembled back into a functionally equivalent binary.

## Project Files

### Binary to Reverse Engineer

- **firmware-dump.bin** - 128KB Flash ROM dump containing all 4 banks ($00000-$1FFFF)
  - Bank 0 ($00000-$07FFF) → Maps to $8000-$FFFF
  - Bank 1 ($08000-$0FFFF) → Maps to $8000-$FFFF
  - Bank 2 ($10000-$17FFF) → Maps to $8000-$FFFF
  - Bank 3 ($18000-$1FFFF) → Maps to $8000-$FFFF (WDC factory firmware - **PRIMARY TARGET**)

### Include Files (ca65 format)

- **w65c02sxb.inc** - W65C02SXB board definitions (memory map, I/O addresses)
- **w65c22.inc** - VIA (Versatile Interface Adapter) register definitions
- **w65c21.inc** - PIA (Peripheral Interface Adapter) register definitions  
- **w65c51.inc** - ACIA (Asynchronous Communications Interface Adapter) register definitions

### Documentation

- **QUICKREF.md** - Quick hardware reference (I/O addresses, registers)
- **docs/** - Complete technical documentation (concepts, architecture, hardware)
- **datasheets/** - Hardware datasheets directory:
  - `W65C02SXB.pdf` - Board documentation
  - `W65C02SXB-schematic.pdf` - **Board schematic (CRITICAL)**
  - `w65c02s.pdf` - W65C02S CPU datasheet
  - `w65c22.pdf` - W65C22 VIA datasheet
  - `w65c21.pdf` - W65C21 PIA datasheet
  - `w65c51n.pdf` - W65C51N ACIA datasheet
  - `FT245RL.pdf` - FT245RL USB FIFO interface datasheet
  - `SST39SFXXXA.pdf` - Flash ROM datasheet (for ROM programming routines)

## Hardware Architecture

### Memory Map

```text
$0000-$7FFF : RAM (32KB SRAM)
$7F80-$7F8F : ACIA1 (W65C51N) - Serial (optional)
$7FA0-$7FAF : PIA1 (W65C21) - Parallel I/O
$7FC0-$7FCF : VIA1 (W65C22) - General purpose I/O
$7FE0-$7FEF : VIA2 (W65C22) - USB interface + ROM banking
$8000-$FFFF : ROM (32KB window into 128KB Flash)
```

### ROM Banking System

Bank selection via **VIA2 CA1/CB1** (PCR register at $7FEC):

| CA1 | CB1 | Bank | Address Range | Usage                              |
|-----|-----|------|---------------|------------------------------------|
|  0  |  0  |  0   | $00000-$07FFF | User bank                          |
|  0  |  1  |  1   | $08000-$0FFFF | User bank                          |
|  1  |  0  |  2   | $10000-$17FFF | User bank                          |
|  1  |  1  |  3   | $18000-$1FFFF | **WDC firmware (PRIMARY TARGET)**  |

### USB Communication (NOT Serial!)

The board uses an **FT245RL USB FIFO chip** connected to VIA2:

- **VIA2 Port A** ($7FE1): 8-bit bidirectional data bus
- **VIA2 Port B** ($7FE0): Control signals
  - Bit 0: TXE# (input) - Low when can transmit
  - Bit 1: RXF# (input) - Low when data available
  - Bit 2: WR (output) - Write strobe
  - Bit 3: RD# (output) - Read strobe

**Important:** This is NOT a UART/ACIA interface. It's direct USB FIFO communication.

### Interrupt Vectors ($FFFA-$FFFF)

```text
$FFFA-$FFFB : NMI vector
$FFFC-$FFFD : RESET vector
$FFFE-$FFFF : IRQ/BRK vector
```

## Development Tools

### Assembler/Linker

- **ca65** - 6502/65C02 macro assembler (part of cc65 suite)
- **ld65** - Linker (part of cc65 suite)
- **Makefile** - Build system

### Documentation

- ca65 Manual: <https://www.cc65.org/doc/ca65-4.html>
- cc65 Project: <https://www.cc65.org/>

### Installation (macOS)

```bash
brew install cc65
```

## Reverse Engineering Workflow

### Phase 1: Initial Analysis

1. **Extract interrupt vectors** from $FFFA-$FFFF (Bank 3)
2. **Identify reset routine** starting at RESET vector
3. **Map initialization code** (VIA/ACIA setup, RAM initialization)
4. **Identify main loop** structure
5. **Find ROM banking code** (VIA2 PCR manipulation)

### Phase 2: Disassembly

1. **Disassemble code sections** systematically
2. **Identify subroutines** by JSR/RTS patterns
3. **Label all subroutines** with descriptive names
4. **Document stack usage** and calling conventions
5. **Identify data sections** (strings, tables, constants)

### Phase 3: USB/FIFO Protocol

1. **Analyze USB communication routines** (VIA2 Port A/B usage)
2. **Document protocol** for send/receive operations
3. **Identify command handlers** (XMODEM, monitor commands)
4. **Map out debugging interface** (TIDE debugger protocol)

### Phase 4: Flash ROM Programming

1. **Locate Flash ROM routines** (SST39SF commands)
2. **Document erase sequence** (sector erase, chip erase)
3. **Document program sequence** (byte program, verify)
4. **Identify bank switching code** for multi-bank operations

### Phase 5: Source Code Generation

1. **Create modular source files** organized by function
2. **Add comprehensive comments** explaining each routine
3. **Create ca65 configuration file** (.cfg) for memory layout
4. **Implement Makefile** for automated builds
5. **Verify assembled output** matches original binary

## Source Code Organization

### Suggested Structure

```text
firmware/
├── src/
│   ├── main.s          # Entry point, vectors, initialization
│   ├── usb.s           # USB/FT245RL communication routines
│   ├── monitor.s       # Monitor/debugger commands
│   ├── flash.s         # Flash ROM programming routines
│   ├── xmodem.s        # XMODEM protocol implementation
│   ├── banking.s       # ROM bank switching utilities
│   └── utils.s         # Utility routines (delay, conversion, etc.)
├── inc/
│   ├── w65c02sxb.inc   # (existing)
│   ├── w65c22.inc      # (existing)
│   ├── w65c51.inc      # (existing)
│   └── w65c21.inc      # (existing)
├── firmware-dump.bin   # Original binary (reference)
├── sxb.bin             # Build output
├── sxb.cfg             # ca65 linker configuration
├── Makefile            # Build system
└── README.md           # Build and usage instructions
```

## Analysis Tools and Techniques

### Binary Analysis

```bash
# Hexdump with addresses
hexdump -C firmware-dump.bin | less

# Extract specific bank (e.g., Bank 3)
dd if=firmware-dump.bin of=bank3.bin bs=1 skip=$((0x18000)) count=$((0x8000))

# Find ASCII strings
strings -t x firmware-dump.bin

# Disassemble with da65 (ca65 disassembler)
da65 --cpu 65C02 --start-addr 0x8000 bank3.bin
```

### Identifying Code Patterns

- **Subroutines:** Look for RTS ($60) or RTI ($40)
- **Initialization:** Code immediately after RESET vector
- **Loops:** Branch instructions (BNE, BEQ, BPL, BMI)
- **Data tables:** Sequences not matching valid opcodes
- **ROM banking:** Access to VIA2 PCR ($7FEC)
- **USB I/O:** Access to VIA2 ports ($7FE0, $7FE1)

### Key Addresses to Investigate

Based on typical 6502 ROM monitor designs:

- **Reset vector handler** - First code to run
- **I/O initialization** - Setting up VIA/ACIA registers
- **Monitor prompt loop** - Command input/parsing
- **XMODEM implementation** - File transfer protocol
- **Memory display/edit** - Common monitor functions
- **Flash programming** - ROM write routines

## Documentation Requirements

### Code Comments

- **Every subroutine:** Function description, parameters, return values
- **Complex operations:** Step-by-step explanation
- **Hardware access:** Register names and purposes
- **Magic numbers:** Explain all constants (use .equ definitions)
- **Algorithms:** Document protocols (XMODEM, Flash commands)

### Example Comment Style

```asm
;===============================================================================
; SEND_USB_BYTE - Send a byte via USB (FT245RL)
;-------------------------------------------------------------------------------
; Inputs:
;   A = Byte to send
; Outputs:
;   None (A, X, Y preserved)
; Modifies:
;   Flags
; Description:
;   Waits for TXE# to go low (FT245 ready), then writes byte to Port A
;   and pulses WR signal. Implements timeout to prevent hanging.
;===============================================================================
```

## Important Considerations

### Reverse Engineering Ethics

- This is the **WDC factory firmware** for learning purposes
- Goal is **understanding**, not unauthorized copying
- **Document thoroughly** to add educational value
- **Credit WDC** as original authors

### Technical Challenges

1. **Undocumented protocols** - USB/debugging protocol may require experimentation
2. **Timing-dependent code** - Delays may use cycle counting
3. **Self-modifying code** - Some 6502 programs modify themselves
4. **Data vs. code** - Distinguishing data tables from code
5. **Indirect addressing** - Jump tables, function pointers

### Hardware References

When analyzing code:

1. **Cross-reference with schematic** (`W65C02SXB-schematic.pdf`)
2. **Check chip datasheets** for register functions
3. **Verify with QUICKREF.md** for I/O addresses and `docs/hardware/` for details
4. **Note any discrepancies** between documentation and code

## ca65 Assembler Specifics

### Syntax Differences from Traditional 6502 Assembly

```asm
; Labels (no colon)
label:          ; Traditional
label           ; ca65 style (colon optional)

; Constants
CONST   .equ    $1234   ; ca65
CONST   =       $1234   ; Traditional (also works in ca65)

; Data bytes
        .byte   $12, $34, $56   ; ca65
        .db     $12, $34, $56   ; Traditional (not ca65)

; Strings
        .asciiz "Hello"         ; ca65 (null-terminated)
        .byte   "Hello", $00    ; Explicit null

; Include files
        .include "file.inc"     ; ca65

; Address directives
        .org    $8000           ; Set address
        .segment "CODE"         ; Use segment (preferred)
```

### Linker Configuration (.cfg file)

You'll need to create a `sxb.cfg` file defining memory layout:

```text
MEMORY {
    RAM:   start = $0000, size = $8000, type = rw, file = "";
    ROM:   start = $8000, size = $8000, type = ro, file = %O, fill = yes;
}

SEGMENTS {
    ZEROPAGE: load = RAM, type = zp;
    BSS:      load = RAM, type = bss;
    CODE:     load = ROM, type = ro;
    VECTORS:  load = ROM, type = ro, start = $FFFA;
}
```

## Build Process

### Typical Makefile Structure

```makefile
AS = ca65
LD = ld65
ASFLAGS = -t none -l
LDFLAGS = -C sxb.cfg -m sxb.map

SOURCES = main.s usb.s monitor.s flash.s
OBJECTS = $(SOURCES:.s=.o)

all: sxb.bin

sxb.bin: $(OBJECTS)
    $(LD) $(LDFLAGS) -o $@ $(OBJECTS)

%.o: %.s
    $(AS) $(ASFLAGS) -o $@ $<

clean:
    rm -f $(OBJECTS) sxb.bin sxb.map
```

## Testing and Verification

### Binary Comparison

```bash
# Compare rebuilt binary with original
cmp sxb.bin bank3.bin

# Visual diff
hexdump -C sxb.bin > rebuilt.hex
hexdump -C bank3.bin > original.hex
diff -u original.hex rebuilt.hex
```

### Functional Testing

Since this is for **learning only**:

- **DO NOT flash** rebuilt ROM to actual hardware yet
- **Focus on understanding** the code first
- **Document findings** in comments and separate notes

## Questions and Uncertainties

When encountering unclear code:

1. **Document the uncertainty** in comments
2. **Provide multiple interpretations** if possible
3. **Cross-reference with datasheets** and schematics
4. **Note for further investigation** with TODO comments
5. **Test hypotheses** if possible without hardware risk

## Agent Checklist

When working on this project, an agent should:

- [ ] Read **QUICKREF.md** for I/O addresses and **docs/** for detailed documentation
- [ ] Review **W65C02SXB-schematic.pdf** for hardware details
- [ ] Check relevant datasheets (FT245RL, SST39SF, W65C22)
- [ ] Extract and analyze interrupt vectors from firmware-dump.bin
- [ ] Follow the reset vector to find initialization code
- [ ] Create well-organized source files with clear naming
- [ ] Use existing .inc files for hardware definitions
- [ ] Add comprehensive comments explaining each routine
- [ ] Document USB/FIFO protocol implementation
- [ ] Document Flash ROM programming sequences
- [ ] Create appropriate Makefile and .cfg files
- [ ] Verify assembled code can be built successfully
- [ ] Note any uncertainties or undocumented behaviors

## Success Criteria

The project is successful when:

1. **Complete disassembly** of Bank 3 firmware into ca65 source
2. **Comprehensive documentation** explaining all routines
3. **Buildable source** that assembles without errors
4. **Binary match** (or understood differences) with original
5. **Educational value** - Clear enough for learning 6502 programming
6. **Protocol documentation** - USB and Flash ROM operations explained
7. **Architecture clarity** - Banking and I/O usage well-documented

---

**Start with:** Extracting Bank 3 from firmware-dump.bin and analyzing the reset vector to understand the initialization sequence.
