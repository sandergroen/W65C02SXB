# Firmware Architecture: Modular Design

## Introduction

The W65C02SXB firmware is organized into **8 modular source files**, each with a specific responsibility. This document explains the architecture and how the modules work together.

If you want to understand **how a specific part works** (USB, ROM banking, interrupts), this guide will point you to the right module and walkthrough.

## Quick Reference: Module Directory

| Module | File | Address Range | Purpose |
|--------|------|---------------|---------|
| **Header** | `src/data.s` | $8000-$80FF | Version string, function pointers |
| **Core** | `src/main.s` | $8100-$81A8 | Reset handler, CPU detection, vectors |
| **Monitor** | `src/monitor.s` | $81A9-$81F9 | USB sync loop, command dispatch |
| **Commands** | `src/commands.s` | $81FA-$8403 | Command handlers (0-9) |
| **Interrupts** | `src/interrupts.s` | $8404-$846D | IRQ/BRK handling, CPU state save |
| **USB** | `src/usb.s` | $8476-$851E | FT245RL communication & initialization |
| **Banking** | `src/banking.s` | $8529-$8530 | ROM bank selection control |
| **Legacy** | `src/via2.s` | $8537 | Placeholder for alignment |

---

## Firmware Execution Flow

Here's what happens when you power on the W65C02SXB:

```text
┌──────────────┐
│  Power On    │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────┐
│ CPU reads RESET vector       │
│ ($FFFC-$FFFD)                │
└──────┬───────────────────────┘
       │ Points to $8115
       ▼
┌──────────────────────────────┐
│ RESET_HANDLER (main.s)       │
│ - JSR SAVE_CPU_STATE         │
│ - JMP to Monitor             │
└──────┬───────────────────────┘
       │
       ▼
┌──────────────────────────────┐
│ MONITOR_LOOP (monitor.s)     │
│ - Wait for USB sync ($55 $AA)│
│ - Dispatch command byte      │
└──────┬───────────────────────┘
       │
       ├──► Command 0-9?
       │    (commands.s)
       │
       └──► Repeat until reset
```

### 1. **Header Module** (`src/data.s`)

The first 256 bytes ($8000-$80FF) contain:

- **WDC Signature** - "WDC" ASCII string
- **Version Information** - Identifies firmware revision
- **Function Pointer Table** - Allows debuggers to find routines

**When is it used?** 
- Debuggers read this to identify the firmware
- Host software may check the signature
- Not directly called by the firmware itself

**Learn more:** See [reset-handler walkthrough](walkthroughs/reset-handler.md)

---

### 2. **Core Module** (`src/main.s`)

Location: $8100-$81A8

**Key Routines:**
- `RESET_HANDLER` ($8115) - Entry point after power-on or reset
- `SAVE_CPU_STATE` ($811B) - Detect CPU type and initialize vectors
- `IRQ_HANDLER` ($8100) - Indirect jump for interrupts
- `NMI_HANDLER` ($8104) - Non-maskable interrupt handler

**What happens here:**
1. CPU type detection (NMOS 6502 vs CMOS 65C02)
2. Interrupt vector initialization (RAM $7E70-$7E73)
3. Jump to monitor loop

**When is it used?** 
- Every time the board starts or resets
- Whenever an interrupt (IRQ/NMI) fires

**Learn more:** See [reset-handler walkthrough](walkthroughs/reset-handler.md)

---

### 3. **Monitor Module** (`src/monitor.s`)

Location: $81A9-$81F9

**Key Routine:**
- `MONITOR_LOOP` ($81A9) - Main event loop

**What happens here:**
1. Waits for USB sync pattern ($55, $AA from host)
2. Waits for USB checksum byte ($CC)
3. Waits for command byte (0-9)
4. Dispatches to appropriate command handler
5. Sends response back over USB
6. Loops back to step 1

**USB Protocol:**
```
Host ──────► Device (SXB)
$55          [Wait for sync1]
$AA          [Wait for sync2]
$CC          [Wait for checksum]
(cmd)        [Dispatch command 0-9]

Device ────► Host
$XX          [Send response]
```

**When is it used?**
- Continuously while waiting for commands from the PC
- Most of the time - the firmware is not a real-time system!

**Learn more:** 
- [USB Communication walkthrough](walkthroughs/usb-communication.md)
- [Commands Overview](COMMANDS_OVERVIEW.md)

---

### 4. **Commands Module** (`src/commands.s`)

Location: $81FA-$8403

**Key Routines:**
- `cmd_0` - Get system status (version, CPU type)
- `cmd_1` - Write memory with sequence numbers
- `cmd_2` - Write memory with 24-bit address
- `cmd_3` - Read memory with 24-bit address
- `cmd_4` - Get system information (29 bytes)
- `cmd_5` - Execute user code
- `cmd_6` to `cmd_9` - Reserved, status, and test routines

**What happens here:**
- Each command handler reads parameters from USB
- Performs the requested operation (memory read/write, code execution)
- Sends results back over USB

**When is it used?**
- Dispatched from MONITOR_LOOP when a command byte arrives
- Only one command executes at a time

**Learn more:** [Commands Overview](COMMANDS_OVERVIEW.md)

---

### 5. **Interrupts Module** (`src/interrupts.s`)

Location: $8404-$846D

**Key Routines:**
- Interrupt detection and CPU state save
- IRQ/BRK differentiation
- Error reporting

**What happens here:**
1. When an interrupt fires, CPU jumps to address in RAM ($7E72-$7E73)
2. This routine saves the entire CPU state to RAM ($7E00-$7E13)
3. Differentiates between IRQ and BRK (by examining stack)
4. Reports error code over USB
5. Returns to monitor loop

**When is it used?**
- Whenever an interrupt (IRQ) or BRK instruction fires
- Typically during user code execution (commands.s `cmd_5`)

**Learn more:** [CPU State Save walkthrough](walkthroughs/cpu-state-save.md)

---

### 6. **USB Module** (`src/usb.s`)

Location: $8476-$851E

**Key Routines:**
- `HW_INIT_IO` ($8476) - Initialize VIA2 and FT245RL
- `USB_RECEIVE_BYTE` ($84CB) - Read byte from FT245RL
- `USB_SEND_BYTE` ($84F0) - Write byte to FT245RL
- `DELAY_SPIN` ($851E) - Timing loop for initialization

**What happens here:**
- **Initialization**: Sets up VIA2 port directions and control signals
- **Receive**: Polls RXF# (receive buffer full), strobes RD#, reads data
- **Send**: Polls TXE# (transmit buffer empty), strobes WR, writes data
- **Timing**: Provides nanosecond-precision delays

**Hardware Connection:**
- VIA2 Port A ($7FE1) - 8-bit data bus
- VIA2 Port B ($7FE0) - Control signals (RXF#, TXE#, RD#, WR)

**Protocol Details:**
The FT245RL is NOT a UART - it's a simple FIFO interface:

```
READ (Receive from PC):
1. Poll RXF# (bit 1 of Port B) until LOW (data ready)
2. Set RD# HIGH (inactive)
3. Set RD# LOW (read strobe)
4. Wait 50ns for setup time
5. Read data from Port A
6. Release RD# (set HIGH)

WRITE (Send to PC):
1. Poll TXE# (bit 0 of Port B) until LOW (buffer ready)
2. Write data to Port A
3. Set WR HIGH (inactive)
4. Set WR HIGH then LOW (write strobe)
5. Wait 50ns for setup time
```

**When is it used?**
- `HW_INIT_IO` - Called once during RESET_HANDLER
- `USB_RECEIVE_BYTE` - Called every time monitor needs input
- `USB_SEND_BYTE` - Called every time monitor sends output
- `DELAY_SPIN` - Called during initialization and protocol timing

**Learn more:** 
- [USB Communication walkthrough](walkthroughs/usb-communication.md)
- [USB FIFO hardware guide](hardware/usb-fifo.md)

---

### 7. **Banking Module** (`src/banking.s`)

Location: $8529-$8530

**Key Routines:**
- `SAVE_PCR` ($8529) - Save current ROM bank selection
- `RESTORE_PCR` ($8530) - Restore saved ROM bank selection

**What happens here:**
- **SAVE_PCR**: Reads VIA2 PCR (Peripheral Control Register) and stores it in shadow RAM ($7E1C)
- **RESTORE_PCR**: Retrieves saved PCR from shadow RAM and writes it back to VIA2

**Why is this important?**
The W65C02SXB has 128KB of Flash ROM organized into 4 banks of 32KB each. Only one bank is visible at a time (at $8000-$FFFF).

**ROM Banks:**
| Bank | Address Range | Usage |
|------|---------------|-------|
| 0 | $00000-$07FFF | User programs |
| 1 | $08000-$0FFFF | User programs |
| 2 | $10000-$17FFF | User programs |
| 3 | $18000-$1FFFF | WDC firmware (current) |

Bank selection is controlled by VIA2 PCR bits CA1 and CB1.

**When is it used?**
- When executing user code (cmd_5), firmware saves current bank
- If user code crashes or calls BRK, firmware restores bank
- Allows safe multi-bank operations

**Learn more:** [ROM Banking guide](hardware/rom-banking.md)

---

### 8. **Legacy Module** (`src/via2.s`)

Location: $8537

**Status**: DEPRECATED

This module contains only a placeholder for binary alignment. All functionality has been moved to `usb.s` and `banking.s`.

---

## Module Dependencies

Here's a diagram showing which modules call which:

```
┌─────────────┐
│  data.s     │  (No dependencies)
└─────────────┘

┌─────────────────────────────────────┐
│  main.s                             │
│  ├─ calls: SAVE_CPU_STATE           │
│  └─ jumps to: monitor.s             │
└─────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│  monitor.s (Main Event Loop)                               │
│  ├─ imports: USB_RECEIVE_BYTE (usb.s)                      │
│  ├─ imports: USB_SEND_BYTE (usb.s)                         │
│  └─ calls: command handlers (commands.s)                   │
└────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────┐
│  commands.s                            │
│  ├─ imports: USB_RECEIVE_BYTE (usb.s) │
│  ├─ imports: USB_SEND_BYTE (usb.s)    │
│  └─ imports: SAVE_PCR (banking.s)     │
└────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│  interrupts.s                                │
│  ├─ imports: USB_RECEIVE_BYTE (usb.s)       │
│  ├─ imports: USB_SEND_BYTE (usb.s)          │
│  └─ imports: SAVE_PCR (banking.s)           │
└──────────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│  usb.s (Hardware I/O)                        │
│  └─ calls: DELAY_SPIN (within usb.s)        │
└──────────────────────────────────────────────┘

┌──────────────────────────────────┐
│  banking.s (Hardware Abstraction) │
│  └─ accesses: VIA2 registers     │
└──────────────────────────────────┘

┌──────────────────────┐
│  via2.s (Placeholder) │
└──────────────────────┘
```

---

## How to Read the Code

### 1. **Understand the Flow First**
Start with the reset and monitor routines to understand the main execution flow.

**Files to read:** `main.s`, then `monitor.s`

### 2. **Pick a Feature to Study**
- Want to understand **USB**? → Read `usb.s`
- Want to understand **commands**? → Read `commands.s`
- Want to understand **interrupts**? → Read `interrupts.s`
- Want to understand **banking**? → Read `banking.s`

### 3. **Use Walkthroughs**
Each major feature has a detailed walkthrough:
- [Reset Handler walkthrough](walkthroughs/reset-handler.md)
- [USB Communication walkthrough](walkthroughs/usb-communication.md)
- [CPU State Save walkthrough](walkthroughs/cpu-state-save.md)

### 4. **Reference Hardware Documentation**
When you encounter hardware access:
- [VIA Overview](hardware/via-overview.md) - W65C22 chip
- [USB FIFO](hardware/usb-fifo.md) - FT245RL chip
- [ROM Banking](hardware/rom-banking.md) - Bank switching

---

## Building the Firmware

To assemble and link all modules:

```bash
cd /Users/sandergroen/Documenten/65C02SXB/firmware
make clean
make
```

**Build Process:**
1. Assembler (`ca65`) compiles each `.s` file to object (`.o`)
2. Linker (`ld65`) combines objects in Makefile order
3. Result: `sxb.bin` (32KB, ready for flashing)

**Build Order (Critical!):**
```
data.s → main.s → monitor.s → commands.s → interrupts.s → usb.s → banking.s → via2.s
```

The order preserves address locations, ensuring binary equivalence.

---

## Module Statistics

| Metric | Value |
|--------|-------|
| Total lines of code | ~1,700 |
| Number of modules | 8 |
| Number of routines | 30+ |
| Documentation | 100% (all routines have full headers) |
| Binary size | 32KB (128KB ROM with 4 banks) |

---

## Quick Links

- **Want to learn sequentially?** → [Learning Guide](LEARNING_GUIDE.md)
- **Need command reference?** → [Commands Overview](COMMANDS_OVERVIEW.md)
- **Looking for a concept?** → [Concepts](concepts/)
- **Want hardware details?** → [Hardware Guides](hardware/)
- **Need code walkthroughs?** → [Walkthroughs](walkthroughs/)
