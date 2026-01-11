# W65C02SXB Firmware Commands - Complete Overview

## Introduction

The W65C02SXB firmware includes a built-in **monitor** - a debugging interface that lets you control the board over USB. The monitor provides **10 commands** (numbered 0-9) for inspecting and modifying memory, running code, programming Flash ROM, and managing the multi-bank ROM system.

This document provides a complete overview of all commands. For detailed technical information, see [Monitor Commands](architecture/monitor-commands.md).

## Quick Start: The Sync Protocol

Before sending any command, you must **synchronize** with the firmware:

```text
Your Computer         W65C02SXB Firmware
      │                      │
      ├─ send $55 ──────────►│
      │                      │ (waiting...)
      ├─ send $AA ──────────►│
      │                      │ (sync detected!)
      │◄─ receive $CC ───────┤
      │                      │ (ready!)
```

**The pattern:**

- **$55** = `01010101` binary (recognizable pattern)
- **$AA** = `10101010` binary (inverted pattern)
- **$CC** = acknowledgment from firmware

Once you see $CC, you can send your command byte (0-9).

---

## Command Summary Table

| Cmd | Name | Purpose | Parameters | Returns |
| ----- | ------ | --------- | ------------ | --------- |
| **0** | VERSION | Get firmware version | None | Null-terminated string |
| **1** | WRITE_MEM | Write bytes to memory | Address (2), Length (2), Data | $CC |
| **2** | READ_MEM | Read bytes from memory | Address (2), Length (2) | $CC + Data |
| **3** | EXECUTE | Jump to and run code | Address (2) | $CC (then runs code) |
| **4** | FLASH_ERASE | Erase 4KB Flash sector | Address (2) | $CC |
| **5** | FLASH_PROG | Program bytes to Flash | Address (2), Length (2), Data | $CC |
| **6** | Reserved | Not implemented | — | — |
| **7** | Reserved | Not implemented | — | — |
| **8** | GET_STATUS | Read system status | None | $CC + Status bytes |
| **9** | SET_BANK | Select ROM bank (0-3) | Bank (1) | $CC |

---

## Commands in Detail

### Command 0: VERSION

**What it does:** Returns the firmware version string.

**When to use:** Verify the board is communicating, check firmware version compatibility.

**Request format:**

```text
$55 $AA $00
```

**Response:**

```text
$CC "WDC65c02SK WDCMON Version = 2.0.4.3Version Date = Tue Jul  2 2013 16:24"
```

**Example - Python:**

```python
# Send sync + command
send_bytes([0x55, 0xAA, 0x00])

# Receive acknowledgment + version string
ack = receive_byte()  # Should be 0xCC
version = receive_string()  # null-terminated
print(f"Firmware: {version}")
```

---

### Command 1: WRITE_MEM

**What it does:** Write 1 to 65535 bytes to any memory location (RAM or I/O registers).

**When to use:** Load program code, set up data, modify I/O registers, prepare Flash ROM for programming.

**Request format:**

```text
$55 $AA $01 [AddrLo] [AddrHi] [LenLo] [LenHi] [Data...]
             └─ 2 bytes ─┘      └─ 2 bytes ─┘
```

**Response:** $CC

**Address format:** Little-endian (low byte first)

**Example 1 - Write 2 bytes to $0200:**

```text
Memory:       $0200
Data:         "Hi" ($48, $69)
Request:      $55 $AA $01 $00 $02 $02 $00 $48 $69
              └─────┘└─────┘└─────┘└──address──┘└─len─┘└──data──┘
                                    $0200       2 bytes "Hi"
```

**Example 2 - Write a small 6502 program to $0300:**

```asm
; Program: Decrement $0200
$0300:  DEC $0200    ; $CE $00 $02
$0303:  RTS          ; $60

; Request:
$55 $AA $01 $00 $03 $04 $00 $CE $00 $02 $60
```

**⚠️ Caution:** You can write to any address, including I/O registers. Writing wrong values to VIA2 ($7FE0-$7FEF) could change ROM banking or confuse USB communication.

---

### Command 2: READ_MEM

**What it does:** Read 1 to 65535 bytes from any memory location (RAM, ROM, or I/O registers).

**When to use:** Inspect memory contents, verify writes, read I/O status, dump firmware for analysis.

**Request format:**

```text
$55 $AA $02 [AddrLo] [AddrHi] [LenLo] [LenHi]
             └─ 2 bytes ─┘      └─ 2 bytes ─┘
```

**Response:**

```text
$CC [Data...]
```

**Example 1 - Read interrupt vectors:**

```text
Request:      $55 $AA $02 $FA $FF $06 $00
              Read 6 bytes from $FFFA
                                    └─ IRQ/BRK vectors
                                    NMI vector: $FFFA-$FFFB
                                    RESET vector: $FFFC-$FFFD
                                    IRQ vector: $FFFE-$FFFF

Response:     $CC $04 $81 $15 $81 $00 $81
              $CC = ack
              $04 $81 = $8104 (NMI handler)
              $15 $81 = $8115 (RESET handler)
              $00 $81 = $8100 (IRQ handler)
```

**Example 2 - Verify a write:**

```text
; After writing to $0200, verify it:
Request:      $55 $AA $02 $00 $02 $02 $00
              Read 2 bytes from $0200

Response:     $CC $48 $69
              Confirmed! "Hi" is there.
```

---

### Command 3: EXECUTE

**What it does:** Jump to an address and execute code there. When the code returns with `RTS`, execution returns to the
monitor's command loop.

**When to use:** Test your own 65C02 routines, run diagnostics, perform one-time operations.

**Request format:**

```text
$55 $AA $03 [AddrLo] [AddrHi]
             └─ 2 bytes ─┘
```

**Response:** $CC (sent before jumping)

**How it works:**

1. Firmware sends $CC acknowledgment
2. Pushes the monitor loop address on the stack
3. Jumps to your code
4. Your code executes (should end with `RTS`)
5. `RTS` returns to the monitor loop
6. Ready for next command

**Example - Simple test:**

```asm
; Program: Add 5+3 and store result to $0200
$0300:  LDA #$05        ; A9 05
$0302:  CLC             ; 18
$0303:  ADC #$03        ; 69 03
$0305:  STA $0200       ; 8D 00 02
$0308:  RTS             ; 60 (return to monitor)

; Request:
$55 $AA $03 $00 $03
         └─ $0300 ─┘

; After execution, verify with READ_MEM command 2:
$55 $AA $02 $00 $02 $01 $00
Response: $CC $08  (5+3=8, confirmed!)
```

**⚠️ Important:**

- Your code **must end with `RTS`** to return to the monitor
- If your code has an infinite loop, you'll need to reset the board
- Stack frames are preserved, so be careful with stack usage
- I and D flags are as you left them (interrupts may be enabled!)

---

### Command 4: FLASH_ERASE

**What it does:** Erase a 4KB sector of Flash ROM, setting all bytes to $FF.

**When to use:** Before programming new firmware or user code into Flash.

**Request format:**

```text
$55 $AA $04 [AddrLo] [AddrHi]
             └─ 2 bytes ─┘
```

**Response:** $CC (after erase complete)

**Address:** Any address within the 4KB sector to erase. The firmware rounds down to sector boundary.

**Sector layout (SST39SF040):**

Each bank is 32KB, divided into 8 sectors of 4KB:

```text
Bank 3 (WDC Firmware):
  Sector 0: $8000-$8FFF  (maps to $18000-$18FFF in flash)
  Sector 1: $9000-$9FFF
  Sector 2: $A000-$AFFF
  Sector 3: $B000-$BFFF
  Sector 4: $C000-$CFFF
  Sector 5: $D000-$DFFF
  Sector 6: $E000-$EFFF
  Sector 7: $F000-$FFFF
```

**Example:**

```text
Erase sector at $8000:
$55 $AA $04 $00 $80
            └─ $8000 ─┘

Response: $CC
```

**🔴 DANGER:**

```text
╔════════════════════════════════════════════════════════╗
║ DO NOT ERASE BANK 3!                                   ║
║                                                        ║
║ Bank 3 ($F000-$FFFF range) contains the WDC firmware  ║
║ you're currently running. If you erase it:            ║
║                                                        ║
║  • The firmware will be destroyed                     ║
║  • The board will become unbootable                   ║
║  • You'll need an external programmer to recover     ║
║                                                        ║
║ Always check which bank is selected (Command 9)       ║
║ before erasing!                                       ║
╚════════════════════════════════════════════════════════╝
```

---

### Command 5: FLASH_PROG

**What it does:** Program (write) bytes to Flash ROM. Each byte can only be written once per erase cycle.

**When to use:** Write firmware or application code to Flash after erasing.

**Request format:**

```text
$55 $AA $05 [AddrLo] [AddrHi] [LenLo] [LenHi] [Data...]
             └─ 2 bytes ─┘      └─ 2 bytes ─┘
```

**Response:** $CC (after programming complete)

**Important rules:**

1. **Erase first** - Target sector must be erased ($FF) before programming
2. **Write once** - Each byte can only be programmed once (until erased again)
3. **Byte-level** - The firmware programs one byte at a time (SST39SF spec)
4. **Verify** - Use Command 2 to verify the write succeeded

**Example - Program and verify:**

```text
Step 1: Erase sector at $8000
$55 $AA $04 $00 $80
Response: $CC

Step 2: Program 4 bytes at $8000
$55 $AA $05 $00 $80 $04 $00 $A2 $00 $9A $60
         └─$8000─┘ └─4 bytes─┘ └──data──┘
         (LDX #$00, TXS, RTS)

Response: $CC

Step 3: Verify the write
$55 $AA $02 $00 $80 $04 $00
Response: $CC $A2 $00 $9A $60  ✓ Success!
```

---

### Command 6 & 7: Reserved

These commands are not implemented. Sending them causes the firmware to return immediately without action.

---

### Command 8: GET_STATUS

**What it does:** Read system status information including CPU type and board state.

**When to use:** Debug communication issues, check board initialization, detect CPU type.

**Request format:**

```text
$55 $AA $08
```

**Response:**

```text
$CC [Status bytes...]
```

**Status information includes:**

| Offset | Meaning     | Values                                  |
|--------|-------------|-----------------------------------------|
| 0      | CPU Type    | $00 = 6502 (NMOS), $01 = 65C02 (CMOS)   |
| 1+     | Other flags | (varies with firmware version)          |

**Example:**

```text
Request:  $55 $AA $08
Response: $CC $01 [other bytes...]
          
CPU detected: $01 = 65C02 ✓
```

---

### Command 9: SET_BANK

**What it does:** Switch which 32KB bank of Flash ROM is visible at $8000-$FFFF.

**When to use:** Switch between user banks and firmware bank, access different code/data banks.

**Request format:**

```text
$55 $AA $09 [Bank]
             └─ 0-3 ┘
```

**Response:** $CC

**Bank mapping:**

| Bank | Flash Address | LED Status | Use Case |
| ---- | ------------- | ---------- | -------- |
| 0 | $00000-$07FFF | Both ON | User code/data |
| 1 | $08000-$0FFFF | FAMS ON | User code/data |
| 2 | $10000-$17FFF | FA15 ON | User code/data |
| 3 | $18000-$1FFFF | Both OFF | WDC firmware (don't erase!) |

**How it works (low-level):**

The firmware sets VIA2's PCR register bits to select banks:

```text
VIA2 PCR ($7FEC) bits 0-2 control bank lines:
  Bit 0 (CA1): Bank low select
  Bit 1 (CB1): Bank high select
  
Bank 0: %00 → PCR bit 0-1 = 00
Bank 1: %01 → PCR bit 0-1 = 01
Bank 2: %10 → PCR bit 0-1 = 10
Bank 3: %11 → PCR bit 0-1 = 11
```

**Example - Switch to Bank 0:**

```text
Request:  $55 $AA $09 $00
          └─ Bank 0 ─┘

Response: $CC
(ROM at $8000-$FFFF now shows Bank 0 contents)
```

**⚠️ Critical warning:**

When you switch banks, the **ROM code you're running changes!** If you're executing code from ROM and switch banks, the next instruction will be different code from the new bank. This will almost certainly crash.

**Safe procedure:**

1. Run code from RAM only (not ROM)
2. Switch banks
3. Use READ_MEM or EXECUTE to work with new bank
4. Switch back to Bank 3 when done

---

## Typical Workflows

### Workflow 1: Inspect Memory

```text
Goal: Read and display memory contents

Steps:
1. Send sync: $55 $AA (wait for $CC)
2. Command 2: $55 $AA $02 [address] [length]
3. Parse response: $CC followed by data bytes
4. Display data
```

### Workflow 2: Load and Run User Code

```text
Goal: Write a program to RAM and execute it

Steps:
1. Sync: $55 $AA
2. Write program: Command 1 to load at $0300
3. Verify: Command 2 to read back
4. Execute: Command 3 to jump to $0300
5. Program ends with RTS to return
```

### Workflow 3: Update Flash ROM

```text
Goal: Reprogram a sector of Flash

Steps:
1. Sync: $55 $AA
2. Check current bank: Command 9 (ensure not Bank 3!)
3. Erase sector: Command 4
4. Program bytes: Command 5 (multiple times if >$FF bytes)
5. Verify: Command 2
6. Return to Bank 3: Command 9 with bank 3
```

---

## Common Pitfalls and Solutions

| Problem | Cause | Solution |
| ------- | ----- | -------- |
| No response after sync | USB not connected | Check cable, verify board powered |
| Receive wrong address | Little-endian confusion | Remember: Lo byte first! |
| Code doesn't run | Forgot RTS at end | Always end user code with RTS |
| Board hangs | Infinite loop in code | Reset button, choose another address |
| Flash write failed | Sector not erased | Use Command 4 first |
| Can't access new bank | Still in old bank | Use Command 9 to switch |
| Monitor disappeared | Running user code in ROM | Load code to RAM ($0000-$7FFF) |

---

## Quick Reference Card

### Sync Sequence

```text
1. Send $55
2. Send $AA
3. Wait for $CC
```

### Command Dispatch

```text
$55 $AA [cmd 0-9] [parameters...]
         Response begins with $CC
```

### Address Format

```text
Memory: $HHLL (high, low)
Wire:   LL HH (low byte first!)
```

### Common Addresses

```text
RAM:     $0000-$7FFF (32KB user RAM)
VIA2:    $7FE0-$7FEF (USB FIFO & ROM banking)
ROM:     $8000-$FFFF (32KB visible window)
Vectors: $FFFA-$FFFF (interrupt vectors)
```

---

## Summary

The W65C02SXB monitor is a powerful debugging tool:

- **Commands 0-2**: Inspect and manipulate memory and firmware state
- **Command 3**: Run your own code (useful for testing)
- **Commands 4-5**: Program Flash ROM (for deploying custom firmware)
- **Command 8**: Check system status
- **Command 9**: Switch between user code banks and firmware

Master these commands and you can fully control and understand the W65C02SXB board!

---

## Next Steps

- **[Detailed Monitor Commands](architecture/monitor-commands.md)** - In-depth explanation with examples
- **[USB Communication](walkthroughs/usb-communication.md)** - Low-level USB FIFO protocol
- **[Flash Programming](hardware/flash-programming.md)** - Safe ROM programming procedures
- **[Boot Sequence](architecture/boot-sequence.md)** - How firmware initializes

---

## Hands-On Exercises

### Exercise 1: Test Communication

Send Command 0 (VERSION) and parse the response. Print the firmware version string.

### Exercise 2: Memory Inspector

Use Command 2 to read 16 bytes at a time and display them in hex format (like `hexdump`).

### Exercise 3: Simple Program

Write a program that:

1. Loads to $0300
2. Increments a counter at $0200 ten times
3. Returns with RTS

Use Command 1 to write, Command 3 to execute, Command 2 to verify.

### Exercise 4: Bank Switcher

Switch banks and read the version string from each bank. How do they differ?

---

*This overview complements the detailed documentation in [Monitor Commands](architecture/monitor-commands.md). For even more depth on specific topics, see the related guides in `docs/`.*
