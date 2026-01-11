# Monitor Commands

## Introduction

The W65C02SXB firmware includes a powerful built-in **monitor** - a simple command-line interface for debugging and programming. Unlike traditional monitors that use a serial terminal, this one communicates via **USB** using the FT245RL FIFO chip.

The monitor provides 10 commands (0-9) for:

- Reading and writing memory
- Executing code at any address
- Programming the Flash ROM
- Checking system status
- Switching ROM banks

In this document, we'll explore each command and learn how the firmware processes them.

## Prerequisites

Before diving in, you should understand:

- [USB Communication](../walkthroughs/usb-communication.md) - How bytes are sent/received
- [Boot Sequence](boot-sequence.md) - How the firmware starts
- [Memory Map](memory-map.md) - Address space layout

## Connecting to the Monitor

### Hardware Setup

1. Connect the W65C02SXB board via USB
2. The FT245RL chip appears as a USB device (VID: 0403, PID: 6001)
3. Use FTDI drivers or direct USB access

### Software Requirements

You need software that can:

- Send raw bytes to the FT245RL
- Receive raw bytes from the FT245RL
- Handle the sync protocol

**Common options:**

- WDC's TIDE IDE (official tool)
- Custom Python scripts using `pyftdi`
- Platform-specific tools

## The Sync Protocol

Before sending any command, you must **synchronize** with the firmware:

```text
USB Sync Handshake:

    Your Computer                 W65C02SXB
         │                             │
         │──── Send $55 ──────────────►│
         │                             │ (waiting...)
         │──── Send $AA ──────────────►│
         │                             │ (sync detected!)
         │◄─── Receive $CC ────────────│
         │                             │ (ready for command)
         │──── Send command (0-9) ────►│
         │                             │
```

### Why These Specific Bytes?

The sync bytes are specially chosen:

```text
$55 = 01010101 (binary)
$AA = 10101010 (binary)

Together they form a recognizable pattern that's unlikely
to occur randomly in noise or corrupted data.
```

### Sync Code Location

📁 [src/main.s](../../src/main.s) and [src/code_remainder.s](../../src/code_remainder.s) (monitor loop at $81A9)

```asm
; Wait for USB sync sequence
$81B3:  jsr     $84CB           ; USB_RECEIVE_BYTE
$81B6:  cmp     #$55            ; First sync byte?
$81B8:  bne     $81B3           ; No, keep waiting

$81BA:  jsr     $84CB           ; Get second byte
$81BD:  cmp     #$AA            ; Second sync byte?
$81BF:  bne     $81B6           ; No, restart

; Send acknowledgment
$81C1:  lda     #$CC            ; Acknowledgment byte
$81C3:  jsr     $84F0           ; USB_SEND_BYTE
```

## Command Processing

After sync, the firmware reads one byte (0-9) and dispatches to the appropriate handler:

```text
Command Dispatch Flow:

     ┌─────────────────┐
     │  Receive byte   │
     └────────┬────────┘
              │
              ▼
     ┌─────────────────┐
     │  Is it 0-9?     │──No──► Ignore, restart sync
     └────────┬────────┘
              │ Yes
              ▼
     ┌─────────────────┐
     │ cmd × 2 = index │  (each entry is 2 bytes)
     └────────┬────────┘
              │
              ▼
     ┌─────────────────┐
     │ Look up address │
     │ in jump table   │
     └────────┬────────┘
              │
              ▼
     ┌─────────────────┐
     │ Jump to handler │
     └─────────────────┘
```

### The Jump Table Technique

The firmware uses a clever "RTS trick" to jump to handlers:

```asm
; Command dispatch ($81D0-$81E0)
$81D0:  asl     a               ; cmd × 2 (word index)
$81D1:  tax                     ; X = index
$81D2:  lda     #$81            ; Return address high byte
$81D4:  pha                     ; Push on stack
$81D5:  lda     #$B2            ; Return address low ($81B3-1)
$81D7:  pha                     ; Push on stack
$81D8:  lda     $81E2,x         ; Handler high byte
$81DB:  pha                     ; Push on stack
$81DC:  lda     $81E1,x         ; Handler low byte
$81DF:  pha                     ; Push on stack
$81E0:  rts                     ; "Return" to handler!
```

The `RTS` instruction normally returns from a subroutine by pulling an address from the stack. Here, we **pushed** the handler address, so `RTS` jumps to it! When the handler finishes with its own `RTS`, it "returns" to $81B3 (the sync loop).

## Command Quick Reference

| Cmd | Address | Name | Description |
| --- | ------- | ---- | ----------- |
| 0 | $81F4 | VERSION | Get firmware version |
| 1 | $81F9 | WRITE_MEM | Write bytes to memory |
| 2 | $822C | READ_MEM | Read bytes from memory |
| 3 | $82AE | EXECUTE | Execute code at address |
| 4 | $8306 | FLASH_ERASE | Erase Flash sector |
| 5 | $8398 | FLASH_PROG | Program Flash ROM |
| 6 | $83CB | (reserved) | Not implemented |
| 7 | $83CB | (reserved) | Not implemented |
| 8 | $83DE | GET_STATUS | Read system status |
| 9 | $83EF | SET_BANK | Select ROM bank |

### Jump Table in ROM

📁 Located at $81E1 in ROM

```asm
; Command handler jump table
; Format: low byte, high byte (little-endian)

$81E1:  .byte   $F4, $81        ; Command 0: $81F4 (VERSION)
$81E3:  .byte   $F9, $81        ; Command 1: $81F9 (WRITE_MEM)
$81E5:  .byte   $2C, $82        ; Command 2: $822C (READ_MEM)
$81E7:  .byte   $AE, $82        ; Command 3: $82AE (EXECUTE)
$81E9:  .byte   $06, $83        ; Command 4: $8306 (FLASH_ERASE)
$81EB:  .byte   $98, $83        ; Command 5: $8398 (FLASH_PROG)
$81ED:  .byte   $CB, $83        ; Command 6: $83CB (reserved)
$81EF:  .byte   $CB, $83        ; Command 7: $83CB (reserved)
$81F1:  .byte   $DE, $83        ; Command 8: $83DE (GET_STATUS)
$81F3:  .byte   $EF, $83        ; Command 9: $83EF (SET_BANK)
```

---

## Command Details

### Cmd 0: VERSION

**Handler address:** $81F4

Returns firmware identification and version information. Use this to verify the firmware is responding and check compatibility.

**Request:**

```text
┌──────┬──────┬──────┐
│ $55  │ $AA  │ $00  │
└──────┴──────┴──────┘
  sync   sync   cmd
```

**Response:**

```text
┌──────┬─────────────────────────────────┐
│ $CC  │ Version string (null-terminated)│
└──────┴─────────────────────────────────┘
  ack    "WDC65c02SK WDCMON Version..."
```

The firmware returns the string from $8008:

```text
WDC65c02SK WDCMON Version =  2.0.4.3Version Date = Tue Jul  2 2013 16:24
```

---

### Cmd 1: WRITE_MEM

**Handler address:** $81F9

Write bytes to any memory location (RAM or I/O registers).

**Request:**

```text
┌──────┬──────┬──────┬───────┬───────┬───────┬───────┬─────────┐
│ $55  │ $AA  │ $01  │ AddrL │ AddrH │ LenL  │ LenH  │ Data... │
└──────┴──────┴──────┴───────┴───────┴───────┴───────┴─────────┘
  sync   sync   cmd    address        length         bytes
```

**Response:** $CC (acknowledgment)

**Parameters:**

| Field | Size | Description |
|-------|------|-------------|
| AddrL | 1 | Target address low byte |
| AddrH | 1 | Target address high byte |
| LenL | 1 | Byte count low |
| LenH | 1 | Byte count high |
| Data | N | Bytes to write |

**Example - Write "Hi" to $0200:**

```text
Send: $55 $AA $01 $00 $02 $02 $00 $48 $69
                  └─addr─┘ └─len──┘ └─data─┘
                  $0200    2 bytes   "Hi"
```

⚠️ **Warning:** You can write to any address, including I/O registers! Writing wrong values to VIA2 could change ROM banking.

---

### Cmd 2: READ_MEM

**Handler address:** $822C

Read bytes from any memory location.

**Request:**

```text
┌──────┬──────┬──────┬───────┬───────┬───────┬───────┐
│ $55  │ $AA  │ $02  │ AddrL │ AddrH │ LenL  │ LenH  │
└──────┴──────┴──────┴───────┴───────┴───────┴───────┘
  sync   sync   cmd    address        length
```

**Response:**

```text
┌──────┬─────────────────────┐
│ $CC  │ Data bytes...       │
└──────┴─────────────────────┘
  ack    requested data
```

**Example - Read 16 bytes from $8000:**

```text
Send: $55 $AA $02 $00 $80 $10 $00
                  └─addr─┘ └─len──┘
                  $8000    16 bytes

Receive: $CC $57 $44 $43 ... (firmware header)
```

Useful for: examining memory contents, dumping ROM for analysis, reading I/O register status, verifying writes succeeded.

---

### Cmd 3: EXECUTE

**Handler address:** $82AE

Jump to and execute code at a specified address.

**Request:**

```text
┌──────┬──────┬──────┬───────┬───────┐
│ $55  │ $AA  │ $03  │ AddrL │ AddrH │
└──────┴──────┴──────┴───────┴───────┘
  sync   sync   cmd    address
```

**Response:** $CC (sent before jumping)

**How it works:**

1. Sends $CC acknowledgment
2. Pushes return address (sync loop) on stack
3. Jumps to specified address
4. When your code executes `RTS`, returns to monitor

**Example - Run code at $0300:**

```text
; First, load your code to $0300 using WRITE_MEM
; Then execute it:

Send: $55 $AA $03 $00 $03
                  └─addr─┘
                  $0300
```

**Important:** Your code should end with `RTS` to return to monitor. If your code crashes, reset the board.

---

### Cmd 4: FLASH_ERASE

**Handler address:** $8306

Erase a sector (4KB) or the entire chip of the Flash ROM.

**Request:**

```text
┌──────┬──────┬──────┬───────┬───────┐
│ $55  │ $AA  │ $04  │ AddrL │ AddrH │
└──────┴──────┴──────┴───────┴───────┘
  sync   sync   cmd    sector address
```

**Response:** $CC (after erase complete)

**Sector Addresses (SST39SF040 has 4KB sectors):**

| Sector | Address | Bank |
|--------|---------|------|
| 0 | $8000 | 0 |
| 1 | $9000 | 0 |
| ... | ... | ... |
| 31 | $F000 | 3 |

```text
╔══════════════════════════════════════════════════════════════╗
║  ⚠️ DANGER: Erasing Bank 3 ($18000-$1FFFF) will destroy     ║
║  the WDC firmware! You will need an external programmer      ║
║  to recover the board.                                       ║
║                                                              ║
║  Always verify the current bank before erasing!              ║
╚══════════════════════════════════════════════════════════════╝
```

---

### Cmd 5: FLASH_PROG

**Handler address:** $8398

Program (write) bytes to Flash ROM.

**Request:**

```text
┌──────┬──────┬──────┬───────┬───────┬───────┬───────┬─────────┐
│ $55  │ $AA  │ $05  │ AddrL │ AddrH │ LenL  │ LenH  │ Data... │
└──────┴──────┴──────┴───────┴───────┴───────┴───────┴─────────┘
  sync   sync   cmd    address        length         bytes
```

**Response:** $CC (after programming complete)

**Flash Programming Rules:**

1. **Erase before write** - Sectors must be erased first
2. **Write once** - Each byte can only be programmed once per erase
3. **Byte at a time** - SST39SF uses byte-program algorithm
4. **Verify** - Use READ_MEM to verify after programming

**Typical sequence:**

1. Switch to target bank (Command 9)
2. Erase sector (Command 4)
3. Program bytes (Command 5)
4. Verify (Command 2)

---

### Cmd 6 and 7: Reserved

**Handler address:** $83CB

These commands are not implemented. Sending them returns immediately without action.

---

### Cmd 8: GET_STATUS

**Handler address:** $83DE

Read system status information.

**Request:**

```text
┌──────┬──────┬──────┐
│ $55  │ $AA  │ $08  │
└──────┴──────┴──────┘
  sync   sync   cmd
```

**Response:**

```text
┌──────┬────────────────────┐
│ $CC  │ Status bytes       │
└──────┴────────────────────┘
  ack    system information
```

**Status bytes include:**

| Offset | Content |
|--------|---------|
| 0 | CPU type ($00=NMOS, $01=65C02) |
| 1+ | Various flags and counters |

Useful for: checking CPU detection result, monitoring firmware state, debugging communication issues.

---

### Cmd 9: SET_BANK

**Handler address:** $83EF

Select which ROM bank is active ($8000-$FFFF).

**Request:**

```text
┌──────┬──────┬──────┬──────┐
│ $55  │ $AA  │ $09  │ Bank │
└──────┴──────┴──────┴──────┘
  sync   sync   cmd    0-3
```

**Response:** $CC

**Bank Values:**

| Value | Bank | Flash Range | LEDs |
|-------|------|-------------|------|
| 0 | Bank 0 | $00000-$07FFF | Both ON |
| 1 | Bank 1 | $08000-$0FFFF | FAMS ON |
| 2 | Bank 2 | $10000-$17FFF | FA15 ON |
| 3 | Bank 3 | $18000-$1FFFF | Both OFF |

**How bank switching works:**

The firmware modifies VIA2's PCR register:

```asm
; Bank selection via VIA2 PCR ($7FEC)
; CA1 and CB1 edge bits control bank select lines

Bank 0: PCR = %xxxx0000  (CA1=0, CB1=0)
Bank 1: PCR = %xxxx0001  (CA1=0, CB1=1)
Bank 2: PCR = %xxxx0100  (CA1=1, CB1=0)
Bank 3: PCR = %xxxx0101  (CA1=1, CB1=1)
```

**Important:** After changing banks, the ROM at $8000-$FFFF changes! Code executing from ROM will suddenly be different code. Always return to Bank 3 if you need the monitor.

---

## Complete Session Example

Let's walk through a typical debugging session:

```text
Session: Load and Run a Test Program
=====================================

Step 1: Establish sync
Send:    $55 $AA
Receive: $CC

Step 2: Check version (Command 0)
Send:    $55 $AA $00
Receive: $CC "WDC65c02SK WDCMON..."

Step 3: Write test program to $0300 (Command 1)
Program:
  $0300: LDA #$42      ; A9 42
  $0302: STA $0200     ; 8D 00 02
  $0305: RTS           ; 60

Send:    $55 $AA $01 $00 $03 $06 $00 $A9 $42 $8D $00 $02 $60
                       └─$0300─┘ └6 bytes─┘ └───program────┘
Receive: $CC

Step 4: Verify the write (Command 2)
Send:    $55 $AA $02 $00 $03 $06 $00
Receive: $CC $A9 $42 $8D $00 $02 $60  ✓ Matches!

Step 5: Execute the program (Command 3)
Send:    $55 $AA $03 $00 $03
Receive: $CC
(program runs, stores $42 at $0200, returns)

Step 6: Verify execution (Command 2)
Send:    $55 $AA $02 $00 $02 $01 $00
Receive: $CC $42  ✓ Program worked!
```

---

## Error Handling

### No Response After Sync

If you don't receive $CC after sending sync:

1. Check USB connection
2. Verify board is powered
3. Try reset button
4. Check Bank 3 is selected (both LEDs off)

### Wrong Data Received

If read data seems wrong:

1. Verify address is correct (little-endian!)
2. Check you're in the right bank
3. Ensure sync completed properly

### Timeout Issues

The firmware doesn't have timeouts - it waits forever. Your host software should implement timeouts and retry logic.

---

## Summary

Key points about the monitor:

- Always sync first ($55, $AA, wait for $CC)
- Addresses are little-endian (low byte first)
- Commands return $CC on success
- Bank 3 contains the firmware - don't erase it!
- Use Command 0 to verify communication
- Use Command 2 to verify writes before executing

---

## Next Steps

- [USB Communication](../walkthroughs/usb-communication.md) - Low-level USB details
- [Flash Programming](../hardware/flash-programming.md) - Safe ROM programming
- [ROM Banking](../hardware/rom-banking.md) - Bank switching details

---

## Hands-On Exercises

### Exercise 1: Read the Vectors

Use Command 2 to read the interrupt vectors at $FFFA-$FFFF.

**Question:** What addresses do you get for NMI, RESET, and IRQ?

### Exercise 2: Memory Test

Write a simple memory test:

1. Write $AA to $0200
2. Read it back
3. Write $55 to $0200
4. Read it back

**Question:** What sequence of commands do you need?

### Exercise 3: Find the Version

Use Command 0 to get the version string.

**Question:** What date was the firmware compiled?

---

**Answers:**

**Exercise 1:**

```text
Send: $55 $AA $02 $FA $FF $06 $00
Receive: $CC $04 $81 $15 $81 $00 $81

NMI:   $8104
RESET: $8115
IRQ:   $8100
```

**Exercise 2:**

```text
1. $55 $AA $01 $00 $02 $01 $00 $AA  (write $AA)
2. $55 $AA $02 $00 $02 $01 $00      (read)
3. $55 $AA $01 $00 $02 $01 $00 $55  (write $55)
4. $55 $AA $02 $00 $02 $01 $00      (read)
```

**Exercise 3:**

The version string says: `Tue Jul  2 2013 16:24`

---

📚 **Related Documentation:**

- [HARDWARE.md](../../HARDWARE.md) - Complete hardware reference
- [FT245RL Datasheet](../../datasheets/FT245RL.pdf) - USB FIFO details
